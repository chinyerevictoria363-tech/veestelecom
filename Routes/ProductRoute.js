import express from "express";
import {
	UserActive,
	UserAdminAuth,
	UserAdminDevAuth,
	UserAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import { check, param, query } from "express-validator";
import {
	addProduct,
	deleteProduct,
	editProduct,
	getProduct,
	toggleAllProduct,
} from "../Controllers/ProductController.js";
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import { getCachedProductGeneral } from "../Controllers/TransactionController.js";

let router = express.Router();

export const ProductPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "productdetails",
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
	.get(UserAuth, getCachedProductGeneral, getProduct)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		ProductPermission,
		[check("name", "Product name is required").notEmpty()],
		addProduct
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		ProductPermission,
		[query("enabler", "Enabler option required").notEmpty()],
		toggleAllProduct
	);

router
	.route("/:product")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		ProductPermission,
		[param("product", "Product valid id is required").isMongoId()],
		editProduct
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		ProductPermission,
		[param("product", "Product valid id is required").isMongoId()],
		deleteProduct
	);

export default router;
