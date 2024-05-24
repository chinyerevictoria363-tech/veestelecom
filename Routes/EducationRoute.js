import express from "express";
import { check, param } from "express-validator";
import {
	UserActive,
	UserAdminAuth,
	UserAdminManagerAuth,
	UserAuth,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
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
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import { getCachedProductGeneral } from "../Controllers/TransactionController.js";
import { MaximumLimiter } from "../Middlewares/RateLimiter.js";

let router = express.Router();

export const EducationPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "educationdetails",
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
	.get(UserAuth, getCachedProductGeneral, getEducationPlans)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		EducationPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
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
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProductGeneral,
		getEducationPlans
	);

router.post(
	"/buy",
	UserAuth,
	UserActive,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
	MaximumLimiter,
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
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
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
	EducationPermission,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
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
		EducationPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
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
		EducationPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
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
		EducationPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[param("id", "Valid mongo id required").isMongoId()],
		deleteEducationPlan
	);

export default router;
