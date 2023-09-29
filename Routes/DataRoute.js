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
import PermissionModel from "../Models/PermissionModel.js";
import DataBundleModel from "../Models/DataBundleModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";

let router = express.Router();

export const DataPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "datadetails",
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

let checker = [
	check("price", "Data price is required").isNumeric(),
	check("provider_price", "Data provider price is required").isNumeric(),
	check("networkId", "Provider Network Id required").notEmpty(),
	check("planId", "Provider Plan Id required").notEmpty(),
	check("category", "Data Plan category Id required").isMongoId(),
	check("biller", "Data Plan biller Id required").isMongoId(),
];

if (["TEETOP DIGITALS"]?.includes(process.env?.AGENT_ACCOUNT_NAME)) {
	checker = [
		...checker,
		check("size", "Size [MB,GB,TB] required").notEmpty(),
		check("validity", "Data plan validity required").notEmpty(),
		check("allowance", "Data plan allowance required").isFloat({ min: 0 }),
	];
}

// const doData = async () => {
// 	let allData = await DataBundleModel.find(),
// 		newData = [];

// 	for (let b = 0; b < allData.length; b++) {
// 		let allowance = allData?.[b]?.allowance,
// 			value = parseFloat(allowance),
// 			size = allowance?.replace(/[\d.]/g, "");
// 		await DataBundleModel?.findByIdAndUpdate(allData?.[b]?._id, {
// 			size,
// 			allowance: value,
// 		});
// 		newData?.push({ size, value, allowance });
// 	}
// };
// doData();

router
	.route("/")
	.get(UserAuth, UserActive, getNormalDataBundles)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		DataPermission,
		checker,
		addDataBundle
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		DataPermission,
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
		DataPermission,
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
		DataPermission,
		[param("id", "Data Plan Id required").isMongoId()],
		editDataBundle
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		DataPermission,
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
		DataPermission,
		[param("id", "Data price Id required").isMongoId()],
		editDataBundlePrice
	);

export default router;
