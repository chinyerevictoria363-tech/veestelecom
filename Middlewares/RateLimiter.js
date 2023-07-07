import rateLimit from "express-rate-limit";

const apiLimiter = rateLimit({
	windowMs: 1 * 60 * 1000,
	max: 100,
	standardHeaders: true,
	legacyHeaders: false,
});

const apiLimiterDouble = rateLimit({
	windowMs: 1 * 60 * 1000,
	max: 100 * 2,
	standardHeaders: true,
	legacyHeaders: false,
});

const apiLimiterFive = rateLimit({
	windowMs: 1 * 60 * 1000,
	max: 100 * 5,
	standardHeaders: true,
	legacyHeaders: false,
});

const apiLimiterTen = rateLimit({
	windowMs: 1 * 60 * 1000,
	max: 100 * 10,
	standardHeaders: true,
	legacyHeaders: false,
});

export { apiLimiter, apiLimiterDouble, apiLimiterFive, apiLimiterTen };
