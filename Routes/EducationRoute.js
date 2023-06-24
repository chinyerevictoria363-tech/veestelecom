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
	createEducationPlan,
	deleteEducationPlan,
	generateEducationPin,
	getEducationPlans,
	updateEducationPlan,
	validateEducationID,
} from "../Controllers/EducationController.js";
import { getCachedProduct } from "../Controllers/TransactionController.js";

let router = express.Router();

router
	.route("/")
	.get(UserAuth, getCachedProduct, getEducationPlans)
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
	.get(UserAuth, UserActive, UserNonApiAuth, UserAdminAuth,
		getCachedProduct, getEducationPlans);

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
