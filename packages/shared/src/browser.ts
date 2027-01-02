// Safe to import in code that runs in the browser: nothing here needs Node.js.
export {
  loginSchema,
  type LoginInput,
  type Me,
  registerSchema,
  type RegisterInput,
} from './auth.js';
export * from './enums.js';
export { ERROR_STATUS, type ApiErrorBody, type ErrorCode } from './errors.js';
export { homePageFor } from './home-page.js';
export { canAccessStore, hasPermission, type Permission } from './permissions.js';
export { phoneSchema, profileSchema, type ProfileInput } from './profile.js';
