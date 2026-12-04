import { Injectable } from '@angular/core';
import { RECAPTCHA_TOKEN_COOKIE_KEY } from '../constants/recaptcha.constants';
import { deleteAuthCookie } from '../utils/auth-cookie.util';

/**
 * Los tokens reCAPTCHA v3 son de un solo uso y no deben persistirse ni reutilizarse.
 * Este servicio se mantiene únicamente para limpiar cookies heredadas (`tokenRecaptcha`).
 */
@Injectable({ providedIn: 'root' })
export class RecaptchaTokenService {
  setToken(_token: string | null): void {
    deleteAuthCookie(RECAPTCHA_TOKEN_COOKIE_KEY);
  }

  getToken(): string | null {
    return null;
  }

  clearToken(): void {
    deleteAuthCookie(RECAPTCHA_TOKEN_COOKIE_KEY);
  }
}
