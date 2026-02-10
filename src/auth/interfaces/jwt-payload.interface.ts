export interface JwtPayload {
  sub: number;   
  email: string;
  roleId: number;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}