// This interface must match the return of JwtStrategy.validate()
export interface JwtUserPayload {
  id: number;
  username: string;
}

// We just need to tell TS what our `User` interface looks like by augmenting the existing one.
declare global {
  namespace Express {
    interface User {
      id: number;
      username: string;
    }
  }
}
