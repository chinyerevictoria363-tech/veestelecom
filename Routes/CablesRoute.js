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
import { check, param } from "express-validator";
import {
	addCablesTypes,
	buyCablesPlan,
	deleteCablesTypes,
	editCablesTypes,
	getCablesPlan,
	getCablesType,
	validateCablesIUC,
} from "../Controllers/CablesController.js";
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import { getCachedProductGeneral } from "../Controllers/TransactionController.js";
import {
	MaximumLimiter,
	timeRestrictionMiddlewareAdmin,
} from "../Middlewares/RateLimiter.js";

let router = express.Router();

export const CablesPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "cablesdetails",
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
	.get(UserAuth, getCachedProductGeneral, getCablesPlan)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		CablesPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("name", "Name required").notEmpty(),
			check("image", "Image required").isObject(),
			check("image.url", "Image URL is required").isURL(),
			check("image.id", "Image id is required").notEmpty(),
			check("category", "Category valid id is required").isMongoId(),
		],
		addCablesTypes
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
			check("smartCardNo", "Smart card number is required").isNumeric(),
			check("type", "Cables type is required").notEmpty(),
		],
		buyCablesPlan
	);

router
	.route("/validate")
	.post(
		UserAuth,
		UserActive,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("smartCardNo", "Smart card number is required").isNumeric(),
			check("type", "Cables type is required").notEmpty(),
		],
		validateCablesIUC
	);

router.route("/types").get(UserAuth, getCachedProductGeneral, getCablesType);

router
	?.route("/:cables")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		CablesPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			param("cables", "Cables id is required").isMongoId(),
			check("name", "Name required").notEmpty(),
			check("image", "Image required").isObject(),
			check("image.url", "Image URL is required").isURL(),
			check("image.id", "Image id is required").notEmpty(),
		],
		editCablesTypes
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		CablesPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[param("cables", "Cables id is required").isMongoId()],
		deleteCablesTypes
	);

export default router;
