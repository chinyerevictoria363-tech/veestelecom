import express from "express";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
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
import { getCachedProductGeneral } from "../Controllers/TransactionController.js";
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import {
	MaximumLimiter,
	timeRestrictionMiddlewareAdmin,
} from "../Middlewares/RateLimiter.js";

let router = express.Router();

export const AirtimeToCashPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "airtimetocash",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

router
	.route("/buy")
	.post(
		UserAuth,
		UserActive,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		MaximumLimiter,
		timeRestrictionMiddlewareAdmin,
		[
			check("amount", "Amount is required").isNumeric(),
			check("network", "Network is required").notEmpty(),
			check("phone", "Phone number is required").isMobilePhone("en-NG"),
		],
		buyAirtime
	);

router
	.route("/converter")
	.get(UserAuth, UserNonApiAuth, getConverterHistory)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserNonAdminAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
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
		AirtimeToCashPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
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
		AirtimeToCashPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		timeRestrictionMiddlewareAdmin,
		[param("id", "Valid mongo id re required").isMongoId()],
		successUpdate
	);

router
	.route("/converter-number")
	.get(UserAuth, UserNonApiAuth, getConverterNumber)
	.post(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		AirtimeToCashPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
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
		AirtimeToCashPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			param("id", "Valid mongo id re required").isMongoId(),
			check("telephone", "Mobile number required").isMobilePhone("any"),
		],
		updateNumber
	);

router
	.route("/banks")
	.get(UserAuth, getCachedProductGeneral, getListOfBanks)
	.post(
		UserAuth,
		UserNonApiAuth,
		[
			check("bank_code", "Account bank name/code is required").isNumeric(),
			check("account_number", "Account number is required").isNumeric(),
		],
		getBankAccountName
	);

export default router;
