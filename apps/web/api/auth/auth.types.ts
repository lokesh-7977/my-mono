export interface AuthUser {
  name: string | null;
  email: string;
  avatarUrl: string | null;
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
}

export interface CurrentUser extends AuthUser {
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pinCode: string | null;
}

export interface GoogleLoginResponseData {
  name: string | null;
  email: string;
  avatarUrl: string | null;
  accessToken: string;
}

export interface SessionResponseData {
  user: {
    id: string;
    name: string | null;
    email: string;
    role: string;
    avatarUrl: string | null;
  };
  accessToken: string;
}
