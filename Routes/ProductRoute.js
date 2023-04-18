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

let router = express.Router();

router
	.route("/")
	.get(UserAuth, getProduct)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminDevAuth,
		[check("name", "Product name is required").notEmpty()],
		addProduct
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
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
		[param("product", "Product valid id is required").isMongoId()],
		editProduct
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		[param("product", "Product valid id is required").isMongoId()],
		deleteProduct
	);

export default router;
