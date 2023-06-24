import express from "express";
import {
	addDataBundlePriceForAnotherBiller,
	addDataBundle,
	getNormalDataBundles,
	toggleAllDataPlan,
	buyDataBundle,
	editDataBundle,
	deleteDataBundle,
	editDataBundlePrice,
} from "../Controllers/DataController.js";
import {
	UserActive,
	UserAdminAuth,
	UserAdminManagerAuth,
	UserAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import { check, param, query } from "express-validator";
import { getCachedProduct } from "../Controllers/TransactionController.js";

let router = express.Router();

router
	.route("/")
	.get(UserAuth, UserActive, getCachedProduct, getNormalDataBundles)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[
			check("price", "Data price is required").isNumeric(),
			check("provider_price", "Data provider price is required").isNumeric(),
			check("networkId", "Provider Network Id required").notEmpty(),
			check("planId", "Provider Plan Id required").notEmpty(),
			check("category", "Data Plan category Id required").isMongoId(),
			check("biller", "Data Plan biller Id required").isMongoId(),
		],
		addDataBundle
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		[query("enabler", "Enabler option required").notEmpty()],
		toggleAllDataPlan
	);

router
	.route("/direct-bundles")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProduct,
		getNormalDataBundles
	);

router
	.route("/buy")
	.post(
		UserAuth,
		UserActive,
		[
			check("planId", "Provider Plan Id required").notEmpty(),
			check("phone", "Phone number is required").isMobilePhone("en-NG"),
		],
		buyDataBundle
	);

router
	.route("/manage-price")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[
			check("price", "Data price is required").isNumeric(),
			check("provider_price", "Data provider price is required").isNumeric(),
			check("networkId", "Provider Network Id required").notEmpty(),
			check("planId", "Provider Plan Id required").notEmpty(),
			check("biller", "Data price biller Id required").isMongoId(),
			check("dataplan", "Data Plan Id required").isMongoId(),
		],
		addDataBundlePriceForAnotherBiller
	);

router
	.route("/:id")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[param("id", "Data Plan Id required").isMongoId()],
		editDataBundle
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[param("id", "Data Plan Id required").isMongoId()],
		deleteDataBundle
	);

router
	.route("/manage-price/:id")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		[param("id", "Data price Id required").isMongoId()],
		editDataBundlePrice
	);

export default router;
