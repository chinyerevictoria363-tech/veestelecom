import rateLimit from "express-rate-limit";

const apiLimiter = rateLimit({
	windowMs: 1 * 60 * 1000,
	max: 100,
	standardHeaders: true,
	legacyHeaders: false,
	skipFailedRequests: true,
});

const apiLimiterDouble = rateLimit({
	windowMs: 1 * 60 * 1000,
	max: 100 * 2,
	standardHeaders: true,
	legacyHeaders: false,
	skipFailedRequests: true,
});

const apiLimiterFive = rateLimit({
	windowMs: 0.5 * 60 * 1000,
	max: 100 * 5,
	standardHeaders: true,
	legacyHeaders: false,
	skipFailedRequests: true,
});

const apiLimiterTen = rateLimit({
	windowMs: 0.1 * 60 * 1000,
	max: 100 * 10,
	standardHeaders: true,
	legacyHeaders: false,
	skipFailedRequests: true,
});

export { apiLimiter, apiLimiterDouble, apiLimiterFive, apiLimiterTen };
