import { Body } from './physics/Body';

export type Tuple4<T> = [T, T, T, T];
export type VisitBodyCallback = (body: Body) => boolean | undefined | void;
