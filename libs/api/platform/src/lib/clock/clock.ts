/** Reloj inyectable (D5 del 04): los servicios piden la hora acá, así los tests la manejan. */
export abstract class Clock {
  abstract now(): Date;
}

export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

/** Reloj de test: arranca en una fecha fija y avanza solo cuando se le pide. */
export class FakeClock extends Clock {
  private current: Date;

  constructor(start: Date | string = '2026-12-07T12:00:00.000Z') {
    super();
    this.current = new Date(start);
  }

  now(): Date {
    return new Date(this.current);
  }

  set(at: Date | string): void {
    this.current = new Date(at);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }

  advanceMinutes(minutes: number): void {
    this.advance(minutes * 60_000);
  }
}
