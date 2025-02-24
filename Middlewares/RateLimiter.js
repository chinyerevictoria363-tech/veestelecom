import rateLimit from "express-rate-limit";
import { ErrorResponse } from "./ClassExports.cjs";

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


// Middleware to restrict access based on time
const timeRestrictionMiddleware = (req, res, next) => {
	const now = new Date();

	// Convert to Nigerian time (UTC+1)
	const nigeriaOffset = 1 * 60; // UTC+1 in minutes
	const localTime = new Date(now.getTime() + nigeriaOffset * 60000);

	const hours = localTime.getUTCHours();
	const minutes = localTime.getUTCMinutes();

	// Convert to Nigerian Time (UTC+1)
	// const hour = now.getUTCHours() + 1;

	if (hours > 22 || (hours === 22 && minutes >= 30) || hours < 6) {
		// 10PM - 6AM Nigerian time
		return ErrorResponse(
			res,
			403,
			`Request could not be completed at the moment, please try again later`,
			"request"
		);

		// res.status(403).json({ message: "Access to this endpoint is restricted between 10 PM and 6 AM Nigerian time." });
	}

	next(); // Allow request if outside restricted time
};

// Middleware to restrict access based on time
const timeRestrictionMiddlewareAdmin = (req, res, next) => {
	if (req?.user?.isAdmin) {
		const now = new Date();

		// Convert to Nigerian time (UTC+1)
		const nigeriaOffset = 1 * 60; // UTC+1 in minutes
		const localTime = new Date(now.getTime() + nigeriaOffset * 60000);

		const hours = localTime.getUTCHours();
		const minutes = localTime.getUTCMinutes();

		// Convert to Nigerian Time (UTC+1)
		// const hour = now.getUTCHours() + 1;

		if (hours > 22 || (hours === 22 && minutes >= 30) || hours < 6) {
			// 10PM - 6AM Nigerian time
			return ErrorResponse(
				res,
				403,
				`Request could not be completed at the moment, please try again later`,
				"request"
			);

			// res.status(403).json({ message: "Access to this endpoint is restricted between 10 PM and 6 AM Nigerian time." });
		}
	}
	next(); // Allow request if outside restricted time
};

export {
	apiLimiter,
	apiLimiterDouble,
	apiLimiterFive,
	apiLimiterTen,
	apiLimiterNone,
	MaximumLimiter,
	timeRestrictionMiddleware,
	timeRestrictionMiddlewareAdmin
};
