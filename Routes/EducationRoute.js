import express from "express";
import { check, param } from "express-validator";
import {
	UserActive,
	UserAdminAuth,
	UserAdminManagerAuth,
	UserAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import {
	createEducationPin,
	createEducationPlan,
	deleteEducationPin,
	deleteEducationPlan,
	generateEducationPin,
	getEducationPlans,
	updateEducationPlan,
	validateEducationID,
} from "../Controllers/EducationController.js";

let router = express.Router();

router
	.route("/")
	.get(UserAuth, getEducationPlans)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[
			check("type", "Type required").notEmpty(),
			check("price", "Price required").isNumeric(),
			check("category", "Category required").isMongoId(),
			check("image", "Electricity image is required").isObject(),
			check("image.id", "Electricity image id is required").notEmpty(),
			check("image.url", "Electricity image url is required").notEmpty(),
		],
		createEducationPlan
	);

router
	.route("/direct-education")
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth, getEducationPlans);

router.post(
	"/buy",
	UserAuth,
	UserActive,
	[
		check("numberOfPin", "Number of pin required").isNumeric(),
		check("type", "Type required").notEmpty(),
	],
	generateEducationPin
);

router.post(
	"/validate",
	UserAuth,
	UserActive,
	[
		check("subType", "Education subType required").notEmpty(),
		check("jambID", "JambID required").notEmpty(),
		check("type", "Type required").notEmpty(),
	],
	validateEducationID
);

router.post(
	"/pin",
	UserAuth,
	UserActive,
	UserNonApiAuth,
	UserAdminAuth,
	[
		check("type", "Valid mongo id required").isMongoId(),
		check("pin", "Pin required").notEmpty(),
	],
	createEducationPin
);

router
	.route("/:id/pin")
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		[param("id", "Valid mongo id required").isMongoId()],
		deleteEducationPin
	);

router
	.route("/:id")
	.put(
		UserAuth,
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[
			param("id", "Valid mongo id required").isMongoId(),
			check("price", "Price required").isNumeric(),
		],
		updateEducationPlan
	)
	.delete(
		UserAuth,
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[param("id", "Valid mongo id required").isMongoId()],
		deleteEducationPlan
	);

export default router;
