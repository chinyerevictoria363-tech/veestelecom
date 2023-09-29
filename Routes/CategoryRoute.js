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
	addCategory,
	deleteCategory,
	editBillerListCategory,
	editCategory,
	getCategory,
	switchBillerCategory,
	toggleAllCategory,
} from "../Controllers/CategoryController.js";
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";

let router = express.Router();


export const CategoryPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "categorydetails",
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
export const SwitchBillerPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "switchbillercategory",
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
	.get(UserAuth, getCategory)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		CategoryPermission,
		[
			check("name", "Category name is required").notEmpty(),
			check("product", "Product valid id is required").isMongoId(),
		],
		addCategory
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		CategoryPermission,
		[query("enabler", "Enabler option required").notEmpty()],
		toggleAllCategory
	);

router
	.route("/switch-biller")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		SwitchBillerPermission,
		[
			check("biller", "Biller valid id is required").isMongoId(),
			check("category", "Category valid id is required").isMongoId(),
		],
		switchBillerCategory
	);

router
	.route("/:category/biller")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		SwitchBillerPermission,
		[
			param("category", "Category valid id is required").isMongoId(),
			check("biller", "Biller valid id is required").isMongoId(),
		],
		editBillerListCategory
	);

router
	.route("/:category")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		CategoryPermission,
		[param("category", "Category valid id is required").isMongoId()],
		editCategory
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		CategoryPermission,
		[param("category", "Category valid id is required").isMongoId()],
		deleteCategory
	);

export default router;
