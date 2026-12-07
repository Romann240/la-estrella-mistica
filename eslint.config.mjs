import nx from '@nx/eslint-plugin';
import prettier from 'eslint-config-prettier';

/**
 * Fronteras del monorepo (ver CLAUDE.md y docs/adr/0001, 0002 y 0004).
 * Nx exige que se cumplan TODAS las reglas cuyo sourceTag coincide con el proyecto.
 */
const depConstraints = [
  // Apps del front: solo librerías del front y contratos.
  { sourceTag: 'scope:tienda', onlyDependOnLibsWithTags: ['scope:front', 'type:contracts'] },
  { sourceTag: 'scope:panel', onlyDependOnLibsWithTags: ['scope:front', 'type:contracts'] },
  { sourceTag: 'scope:front', onlyDependOnLibsWithTags: ['scope:front', 'type:contracts'] },

  // API: nunca el front, salvo los tokens (colores de los emails).
  {
    sourceTag: 'scope:api',
    onlyDependOnLibsWithTags: ['scope:api', 'type:contracts', 'type:tokens'],
  },
  // Un módulo usa la plataforma, los contratos y la API pública (index.ts) de otros módulos.
  {
    sourceTag: 'type:module',
    onlyDependOnLibsWithTags: ['type:platform', 'type:contracts', 'type:module'],
  },
  {
    sourceTag: 'type:platform',
    onlyDependOnLibsWithTags: ['type:platform', 'type:contracts', 'type:tokens'],
  },

  // Contratos: nada del repo y, de afuera, solo zod.
  {
    sourceTag: 'type:contracts',
    onlyDependOnLibsWithTags: [],
    allowedExternalImports: ['zod', 'zod/*'],
  },
  { sourceTag: 'type:tokens', onlyDependOnLibsWithTags: [] },
  { sourceTag: 'type:ui', onlyDependOnLibsWithTags: ['type:tokens', 'type:contracts'] },
  { sourceTag: 'type:data-access', onlyDependOnLibsWithTags: ['type:contracts'] },
  { sourceTag: 'type:e2e', onlyDependOnLibsWithTags: ['type:contracts'] },
];

const eslintConfig = [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    ignores: [
      '**/dist',
      '**/out-tsc',
      '**/vitest.config.*.timestamp*',
      '**/test-output',
      '**/playwright-report',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$'],
          depConstraints,
        },
      ],
      // Nada de imports profundos: de otro proyecto solo se usa su index.ts.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@estrella/**/src', '@estrella/**/src/**'],
              message:
                'Importá solo la API pública del proyecto (su index.ts), sin rutas internas.',
            },
          ],
        },
      ],
    },
  },
  prettier,
];

export default eslintConfig;
