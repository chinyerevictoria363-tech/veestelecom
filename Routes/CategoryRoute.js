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

let router = express.Router();

router
	.route("/")
	.get(UserAuth, getCategory)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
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
		[param("category", "Category valid id is required").isMongoId()],
		editCategory
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		[param("category", "Category valid id is required").isMongoId()],
		deleteCategory
	);

export default router;
