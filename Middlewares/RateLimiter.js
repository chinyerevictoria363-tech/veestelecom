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
	windowMs: 1 * 60 * 1000,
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

const apiLimiterNone = rateLimit({
	windowMs: 1 * 60 * 1000,
	max: async (req, res) => {
		if (req.user?.privilege === "reseller" && req?.userAuth === "api") return 0;
		else return 100 * 10;
	},
	standardHeaders: true,
	legacyHeaders: false,
	skipFailedRequests: true,
});

export {
	apiLimiter,
	apiLimiterDouble,
	apiLimiterFive,
	apiLimiterTen,
	apiLimiterNone,
};
