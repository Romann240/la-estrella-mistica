import type {
  Endpoint as ContractEndpoint,
  EndpointBody,
  EndpointConfig,
  EndpointParams,
  EndpointQuery,
} from '@estrella/contracts';
import {
  applyDecorators,
  type CallHandler,
  createParamDecorator,
  type ExecutionContext,
  HttpCode,
  Injectable,
  type NestInterceptor,
  Optional,
  RequestMapping,
  RequestMethod,
  SetMetadata,
  UseInterceptors,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { map, type Observable } from 'rxjs';
import { AppConfig } from '../config/config';
import { problem } from '../errors/api-problem';

export const ENDPOINT_METADATA = 'estrella:endpoint';

/** Endpoints del registro que tienen un controlador (los lee el test de cobertura de D2). */
const implemented = new Set<ContractEndpoint>();

export function implementedEndpoints(): ReadonlySet<ContractEndpoint> {
  return implemented;
}

/** Entrada ya validada con los esquemas del contrato. */
export interface EndpointInput<E extends EndpointConfig> {
  params: EndpointParams<E>;
  query: EndpointQuery<E>;
  body: EndpointBody<E>;
  headers: Record<string, string>;
}

type RequestWithInput = Request & { endpointInput?: EndpointInput<EndpointConfig> };

/**
 * `@Endpoint(endpoints.orders.create)` (D2 del 04): la ruta, el método y el estado de éxito
 * salen del contrato. El interceptor valida la entrada con sus esquemas y, fuera de
 * producción, también la salida.
 */
export function Endpoint(endpoint: ContractEndpoint): MethodDecorator {
  implemented.add(endpoint);
  return applyDecorators(
    RequestMapping({ path: `v1/${endpoint.path}`, method: RequestMethod[endpoint.method] }),
    HttpCode(endpoint.successStatus),
    SetMetadata(ENDPOINT_METADATA, endpoint),
    UseInterceptors(EndpointInterceptor),
  );
}

/** La entrada validada: `handler(@Input() input: EndpointInput<typeof endpoints.x.y>)`. */
export const Input = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<RequestWithInput>().endpointInput,
);

/** El contrato del endpoint que atiende el pedido (para guards e interceptores). */
export function endpointOf(
  reflector: Reflector,
  context: ExecutionContext,
): ContractEndpoint | undefined {
  return reflector.get<ContractEndpoint | undefined>(ENDPOINT_METADATA, context.getHandler());
}

@Injectable()
export class EndpointInterceptor implements NestInterceptor {
  private readonly validateOutput: boolean;

  constructor(
    private readonly reflector: Reflector,
    @Optional() config?: AppConfig,
  ) {
    this.validateOutput = !config?.isProduction;
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const endpoint = endpointOf(this.reflector, context);
    if (!endpoint) return next.handle();
    const request = context.switchToHttp().getRequest<RequestWithInput>();

    if (endpoint.headers) {
      // R-ORDER-08: sin Idempotency-Key el error es propio, no VALIDATION_FAILED.
      const missing = Object.keys(endpoint.headers.shape).filter(
        (name) => request.headers[name] === undefined,
      );
      if (missing.includes('idempotency-key')) throw problem('IDEMPOTENCY_KEY_MISSING');
    }

    request.endpointInput = {
      params: endpoint.params ? endpoint.params.parse(request.params) : undefined,
      query: endpoint.query ? endpoint.query.parse(request.query ?? {}) : undefined,
      headers: endpoint.headers
        ? (endpoint.headers.parse(request.headers) as Record<string, string>)
        : {},
      body:
        endpoint.body && endpoint.bodyKind === 'json'
          ? endpoint.body.parse(request.body ?? {})
          : undefined,
    } as EndpointInput<EndpointConfig>;

    return next.handle().pipe(
      map((result: unknown) => {
        if (endpoint.responseKind === 'empty') return undefined;
        if (endpoint.responseKind === 'csv' || !endpoint.response || !this.validateOutput)
          return result;
        const checked = endpoint.response.safeParse(result);
        if (!checked.success) {
          // Un bug del servidor, no del cliente: 500, y el detalle queda en el log.
          throw new Error(
            `La respuesta de ${endpoint.method} ${endpoint.path} no cumple el contrato: ${JSON.stringify(checked.error.issues)}`,
          );
        }
        return checked.data;
      }),
    );
  }
}
