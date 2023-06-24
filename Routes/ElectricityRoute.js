import express from "express";
import {
	UserActive,
	UserAdminAuth,
	UserAdminManagerAuth,
	UserAuth,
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
import { getCachedProduct } from "../Controllers/TransactionController.js";

let router = express.Router();
router
	.route("/")
	.get(UserAuth, getCachedProduct, getELectricityDisco)
	.post(
		UserAuth,
		UserActive,
		UserAdminAuth,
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
		[query("enabler", "Enabler option required").notEmpty()],
		toggleAllDiscoPlan
	);

router
	.route("/buy")
	.post(
		UserAuth,
		UserActive,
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
		getCachedProduct,
		getELectricityDisco
	);

router
	.route("/:electricity")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[param("electricity", "Electricity disco Id required").isMongoId()],
		editDiscoType
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[param("electricity", "Electricity disco Id required").isMongoId()],
		deleteELectricityPlan
	);

export default router;
