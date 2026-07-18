export const enum FindPortalStatus {
  IterationLimit,
  DetectSeperated,
  PortalFound,
}

export const enum MprStatus {
  NewDirection,
  SubroutineConverge,
  Degenerated,
  Failed,
  FailedNoIntersect,
}

export class MprResult {
  status: MprStatus;

  constructor() {
    this.status = MprStatus.NewDirection;
  }
}

export class FindPortalResult {
  status: FindPortalStatus;

  constructor() {
    this.status = FindPortalStatus.IterationLimit;
  }
}
