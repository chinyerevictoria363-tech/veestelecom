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
	validateSmileEmail,
	removeDataBundlePriceForABiller,
} from "../Controllers/DataController.js";
import {
	UserActive,
	UserAdminAuth,
	UserAdminManagerAuth,
	UserAuth,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import { check, oneOf, param, query } from "express-validator";
import PermissionModel from "../Models/PermissionModel.js";
// import DataBundleModel from "../Models/DataBundleModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import {
	MaximumLimiter,
	timeRestrictionMiddlewareAdmin,
} from "../Middlewares/RateLimiter.js";
// import DataBundleModel from "../Models/DataBundleModel.js";
// import DataPriceModel from "../Models/DataPriceModel.js";
// import CategoryModel from "../Models/CategoryModel.js";
// import axios from "axios";
// import DataPriceModel from "../Models/DataPriceModel.js";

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

if (
	[
		"TEETOP DIGITALS",
		"Vickybest Telecom",
		"Houseaid",
		"Moavox Pay",
		"Kemtech Enterprises",
		"Fantastic Fisayo",
		"V12 Pay",
		"Mel Data Services",
		"Yema Telecom",
		"Vee's Telecom",
		"Bliz",
		"Allbrite Digitals",
	]?.includes(process.env?.AGENT_ACCOUNT_NAME)
) {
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

// let doPrices = async () => {
// 	let allPrices = await DataBundleModel.find().populate("biller billerList"),
// 		newPlans = [];

// 	for (let q = 0; q < allPrices.length; q++) {
// 		const element = allPrices[q];
// 		if (element?.biller?.billerId === "honourworld") {
// 			newPlans?.push(element);
// 			console.log({ biller: element?.biller, list: element.billerList });
// 			await DataBundleModel.findByIdAndUpdate(element?._id, {
// 				biller: null,
// 			});
// 		}
// 		await DataBundleModel.findByIdAndUpdate(element?._id, {
// 			billerList: { $pull: { biller: "643facfb0b83963feae805cb" } },
// 		});
// 	}

// 	console.log({ newPlans, length: newPlans?.length });
// };
// doPrices();

// router.post("/data", async (req, res) => {
// 	try {
// 		let { data } = req?.body,
// 			newData = [];

// 		for (let i = 0; i < data.length; i++) {
// 			let element = data?.[i],
// 				d = {
// 					biller: "64c8d05b8bcce176936449ea",
// 				};
// 			let allowance = element?.allowance,
// 				value = parseFloat(allowance),
// 				size = allowance?.replace(/[\d.]/g, "")?.trim();
// 			d.size = element?.size || size;
// 			d.allowance = value;
// 			d.validity = element?.validity;
// 			d.price = element?.price;
// 			d.provider_price = element?.provider_price;
// 			d.networkId = element?.network;
// 			d.network = element?.network;
// 			d.planId = element?.planId;
// 			d.resellerPrice = element?.reseller_price;
// 			d.topuserPrice = element?.topuser_price;
// 			let cateFind = await CategoryModel.findOne({ categoryId: element?.name });
// 			if (cateFind) d.category = cateFind?._id;
// 			newData?.push(d);

// 			try {
// 				let res = await axios.post(
// 					`http://localhost:9092/api/v1/data`,
// 					{
// 						...d,
// 					},
// 					{
// 						headers: {
// 							Authorization: req.header("Authorization"),
// 						},
// 					}
// 				);
// 				console.log({ done: res?.data?.msg }, { number: i });
// 			} catch (error) {
// 				console.log({
// 					error: error?.response?.data,
// 					number: i,
// 					main: error?.response?.data?.error,
// 				});
// 			}
// 		}

// 		res.json({
// 			newLength: newData?.length,
// 			length: data?.length,
// 			data: newData,
// 		});
// 	} catch (error) {
// 		return res.status(500).json({ msg: error?.message });
// 	}
// });

// router.get("/data-list", async (req, res) => {
// 	try {
// 		console.log("hi");
// 		let allPrices = await DataPriceModel.find().populate("dataplan");

// 		let bundles = allPrices?.filter(item => !item?.dataplan);
// 		for (let index = 0; index < bundles.length; index++) {
// 			await DataPriceModel.findByIdAndDelete(bundles?.[index]?._id);
// 		}
// 		allPrices = await DataPriceModel.find().populate("dataplan");
// 		res.json({ data: allPrices?.filter(item => !item?.dataplan) });
// 	} catch (error) {
// 		return res.status(500).json({ msg: error?.message });
// 	}
// });

router
	.route("/")
	.get(UserAuth, UserActive, getNormalDataBundles)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		DataPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		checker,
		addDataBundle
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		DataPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[query("enabler", "Enabler option required").notEmpty()],
		toggleAllDataPlan
	);
// .patch(async (req, res) => {
// 	let allData = await DataBundleModel.find().populate("biller"),
// 		newData = [];

// 	for (let b = 0; b < allData.length; b++) {
// 		let allowance = allData?.[b];
// 		if (!allowance?.biller) {
// 			await DataBundleModel.findByIdAndDelete(allowance?._id);
// 			await DataPriceModel.deleteMany({ dataplan: allowance?._id });
// 		}
// 	}
// 	allData = await DataBundleModel.find();
// 	for (let b = 0; b < allData.length; b++) {
// 		let allowance = allData?.[b];
// 		newData?.push(allowance?.billerList);
// 	}

// 	res.json({ newData });
// });

router
	.route("/direct-bundles")
	.get(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		getNormalDataBundles
	);

router.route("/buy").post(
	UserAuth,
	UserActive,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
	MaximumLimiter,
	// timeRestrictionMiddlewareAdmin,
	[
		check("planId", "Provider Plan Id required").notEmpty(),
		oneOf([
			[
				check("phone", "Phone number is required").isNumeric(),
				check("network", "Type is required").isIn(["SPECTRANET"]),
			],
			check("phone", "Phone number is required").isMobilePhone("en-NG"),
		]),
	],
	buyDataBundle
);

router
	.route("/validate")
	.post(
		UserAuth,
		UserActive,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("network", "Type is required").isIn(["SMILE"]),
			check("phone", "Email is required").isEmail(),
		],
		validateSmileEmail
	);

router
	.route("/manage-price")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		DataPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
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
		DataPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[param("id", "Data Plan Id required").isMongoId()],
		editDataBundle
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		DataPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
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
		DataPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[param("id", "Data price Id required").isMongoId()],
		[param("id", "Data price Id required").isMongoId()],
		editDataBundlePrice
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		DataPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("biller", "Data price biller Id required").isMongoId(),
			check("dataplan", "Data Plan Id required").isMongoId(),
			param("id", "Data price Id required").isMongoId(),
		],
		removeDataBundlePriceForABiller
	);

export default router;
