import express from "express";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserNonAdminAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import { check, param } from "express-validator";
import { buyAirtime } from "../Controllers/AirtimeController.js";
import {
	addConversion,
	addNumber,
	declinedUpdate,
	getBankAccountName,
	getConverterHistory,
	getConverterNumber,
	getListOfBanks,
	successUpdate,
	updateNumber,
} from "../Controllers/AirtimeConverterController.js";
import { getCachedProduct } from "../Controllers/TransactionController.js";
import { apiLimiterNone, apiLimiterTen } from "../Middlewares/RateLimiter.js";

let router = express.Router();

router
	.route("/buy")
	.post(
		UserAuth,
		UserActive,
		// apiLimiterNone,
		[
			check("amount", "Amount is required").isNumeric(),
			check("network", "Network is required").notEmpty(),
			check("phone", "Phone number is required").isMobilePhone("en-NG"),
		],
		buyAirtime
	);

router
	.route("/converter")
	.get(UserAuth, UserNonApiAuth,apiLimiterTen, getConverterHistory)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserNonAdminAuth,
		apiLimiterTen,
		[
			check("network", "Network type required").notEmpty(),
			check("credit_mode", "Credit mode required").notEmpty(),
			check("reference", "Reference required").notEmpty(),
			check("amount", "Amount required").isNumeric(),
		],
		addConversion
	);

router
	.route("/converter/:id")
	.post(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		apiLimiterTen,
		[
			param("id", "Valid mongo id re required").isMongoId(),
			check("reason", "Reason for decline required").notEmpty(),
		],
		declinedUpdate
	)
	.put(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		apiLimiterTen,[param("id", "Valid mongo id re required").isMongoId()],
		successUpdate
	);

router
	.route("/converter-number")
	.get(UserAuth, UserNonApiAuth,apiLimiterTen, getConverterNumber)
	.post(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		apiLimiterTen,
		[
			check("network", "Network type is required").notEmpty(),
			check("telephone", "Mobile number is required").isMobilePhone("any"),
		],
		addNumber
	);

router
	.route("/converter-number/:id")
	.put(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		apiLimiterTen,
		[
			param("id", "Valid mongo id re required").isMongoId(),
			check("telephone", "Mobile number required").isMobilePhone("any"),
		],
		updateNumber
	);

router
	.route("/banks")
	.get(UserAuth, getCachedProduct,apiLimiterTen, getListOfBanks)
	.post(
		UserAuth,
		UserNonApiAuth,
		apiLimiterTen,
		[
			check("bank_code", "Account bank name/code is required").isNumeric(),
			check("account_number", "Account number is required").isNumeric(),
		],
		getBankAccountName
	);

export default router;
