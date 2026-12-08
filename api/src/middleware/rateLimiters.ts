import rateLimit from "express-rate-limit";

interface RateLimiterConfig {
  windowMs: number;
  max: number;
}

const rateLimitResponse = {
  error: "Demasiadas solicitudes. Intentalo de nuevo mas tarde"
} as const;

const commonOptions = {
  standardHeaders: "draft-8" as const,
  legacyHeaders: false,
  message: rateLimitResponse
};

export const buildGeneralApiRateLimiter = ({ windowMs, max }: RateLimiterConfig) =>
  rateLimit({
    ...commonOptions,
    windowMs,
    limit: max
  });

export const buildLoginRateLimiter = ({ windowMs, max }: RateLimiterConfig) =>
  rateLimit({
    ...commonOptions,
    windowMs,
    limit: max
  });
