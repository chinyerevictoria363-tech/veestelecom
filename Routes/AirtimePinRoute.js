import express from "express";
import {
	UserActive,
	UserAuth,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
} from "../Middlewares/Auth.js";
import { check } from "express-validator";
import { generateAirtimePin } from "../Controllers/AirtimeController.js";
import { MaximumLimiter, timeRestrictionMiddlewareAdmin } from "../Middlewares/RateLimiter.js";

let router = express.Router();

router.route("/buy").post(
	UserAuth,
	UserActive,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
	MaximumLimiter,
	timeRestrictionMiddlewareAdmin,
	[
		check("amount", "Amount is required").isNumeric(),
		check("quantity", "Quantity to be generated is required").isNumeric(),
		check("network", "Network is required").notEmpty(),
		check("name", "Name on card is required").notEmpty(),
	],
	generateAirtimePin
);

export default router;
