export interface AppUser {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
}

declare global {
  namespace Express {
    interface User extends AppUser { }
  }
}

export { };