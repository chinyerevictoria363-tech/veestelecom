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
		if (
			["reseller", "standalone"]?.includes(req?.user?.privilege) &&
			req?.userAuth === "api"
		)
			return 0;
		else return 100 * 10;
	},
	standardHeaders: true,
	legacyHeaders: false,
	skipFailedRequests: true,
});

const apiLimiterMaximum = rateLimit({
	windowMs: 5 * 1000,
	max: 1,
	standardHeaders: true,
	legacyHeaders: false,
});

const MaximumLimiter = (req, res, next) => {
	let limiter = apiLimiter;
	switch (req?.userAuth) {
		case "app":
		case "auth":
		case "webuser":
		case "webadmin":
			limiter = apiLimiterMaximum;
			break;
		default:
			console.log("case default");
			limiter = apiLimiter;
			break;
	}
	// now call the selected middleware and
	// let it handle calling next()
	limiter(req, res, next);
};

export {
	apiLimiter,
	apiLimiterDouble,
	apiLimiterFive,
	apiLimiterTen,
	apiLimiterNone,
	MaximumLimiter,
};
