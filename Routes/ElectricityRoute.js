import express from "express";
import {
	UserActive,
	UserAdminAuth,
	UserAdminManagerAuth,
	UserAuth,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import { check, param, query } from "express-validator";
import {
	addDiscoType,
	buyElectricity,
	deleteELectricityPlan,
	editDiscoType,
	getELectricityDisco,
	toggleAllDiscoPlan,
	validateELectricityMeterNo,
} from "../Controllers/ElectricityController.js";
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import { getCachedProductGeneral } from "../Controllers/TransactionController.js";
import {
	MaximumLimiter,
	timeRestrictionMiddlewareAdmin,
} from "../Middlewares/RateLimiter.js";

let router = express.Router();

export const ElectricityPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "electricitydetails",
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
	.route("/")
	.get(UserAuth, getCachedProductGeneral, getELectricityDisco)
	.post(
		UserAuth,
		UserActive,
		UserAdminAuth,
		ElectricityPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("disco", "Disco conventional name is required").notEmpty(),
			check("fullname", "Disco full name is required").notEmpty(),
			check("image", "Electricity image is required").isObject(),
			check("image.id", "Electricity image id is required").notEmpty(),
			check("image.url", "Electricity image url is required").notEmpty(),
		],
		addDiscoType
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		ElectricityPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[query("enabler", "Enabler option required").notEmpty()],
		toggleAllDiscoPlan
	);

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
			check("type", "Meter Type is required").notEmpty(),
			check("disco", "Disco type is required").notEmpty(),
			check("amount", "Disco amount to be purchased is required").isNumeric(),
			check("meterNo", "Meter Number is required").isNumeric(),
			check("phoneNumber", "Phone number is required").isMobilePhone("en-NG"),
		],
		buyElectricity
	);

router
	.route("/validate")
	.post(
		UserAuth,
		UserActive,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("meterNo", "Meter number is required").isNumeric(),
			check("disco", "Disco is required").notEmpty(),
			check("type", "Electricity type is required").notEmpty(),
		],
		validateELectricityMeterNo
	);

router
	.route("/direct-electricity")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getELectricityDisco
	);

router
	.route("/:electricity")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		ElectricityPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[param("electricity", "Electricity disco Id required").isMongoId()],
		editDiscoType
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		ElectricityPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[param("electricity", "Electricity disco Id required").isMongoId()],
		deleteELectricityPlan
	);

export default router;
