import express from "express";
import {
	UserActive,
	UserAdminAuth,
	UserAdminManagerAuth,
	UserAuth,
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
import { getCachedProduct } from "../Controllers/TransactionController.js";

let router = express.Router();

router
	.route("/")
	.get(UserAuth, getCachedProduct, getCablesPlan)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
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
		[
			check("smartCardNo", "Smart card number is required").isNumeric(),
			check("type", "Cables type is required").notEmpty(),
		],
		validateCablesIUC
	);

router.route("/types").get(UserAuth, getCablesType);

router
	?.route("/:cables")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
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
		UserAdminManagerAuth,
		[param("cables", "Cables id is required").isMongoId()],
		deleteCablesTypes
	);

export default router;
