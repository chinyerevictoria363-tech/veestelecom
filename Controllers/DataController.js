import {
	ErrorResponse,
	getUniquePasscode,
	numberWithCommas,
} from "../Middlewares/ClassExports.cjs";
import axios from "axios";
import { isValidObjectId } from "../Middlewares/Auth.js";
import CategoryModel from "../Models/CategoryModel.js";
import BillerModel from "../Models/BillerModel.js";
import DataBundleModel from "../Models/DataBundleModel.js";
import { validationResult } from "express-validator";
import TransactionModel from "../Models/TransactionModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import WalletModel from "../Models/WalletModel.js";
import DataPriceModel from "../Models/DataPriceModel.js";
import ActivityModel from "../Models/ActivityModel.js";
import moment from "moment";
import bcrypt from "bcryptjs";
import UseCaseModel from "../Models/UseCaseModel.js";
import { referralSystem } from "./ElectricityController.js";
import { client } from "../Server.js";
import { sizes } from "../Routes/CgWalletRoute.js";
import CgBalanceModel from "../Models/CgBalanceModel.js";
import CgHistoryModel from "../Models/CgHistoryModel.js";
import PendingTransactionModel from "../Models/PendingTransactionModel.js";
import { manageWebhookCalls } from "./TransactionController.js";
import { DeleteData } from "./AirtimeController.js";
import BlacklistModel from "../Models/BlacklistModel.js";
import EnvAlt from "../Models/EnvAlt.js";
// import { mailProcessUser } from "./UserController.js";

let currentUsers = [];

export const getNormalDataBundles = async (req, res) => {
	try {
		let find = {},
			res1;
		if (!req?.url?.includes("/direct-bundles")) find = { available: true };

		let data = await DataBundleModel?.find(find)
				.populate(
					req?.user?.isAdmin ? `category biller` : `category`,
					"name categoryId billerId enabler"
				)
				.populate(
					req?.user?.isAdmin
						? {
								path: "billerList",
								populate: {
									path: "price",
								},
						  }
						: null
				)
				.populate(
					req?.user?.isAdmin
						? {
								path: "billerList",
								populate: {
									path: "biller",
									select: "name billerId",
								},
						  }
						: null
				)
				.sort("network biller -price"),
			returnedData = [];

		for (let d = 0; d < data.length; d++) {
			if (req?.userAuth === "api") {
				let datum = {
					planId: data?.[d]?.planId,
					network: data?.[d]?.network,
					price:
						req?.user?.privilege === "standalone"
							? data?.[d]?.standalonePrice ||
							  data?.[d]?.apiPrice ||
							  data?.[d]?.resellerPrice ||
							  data?.[d]?.price
							: data?.[d]?.apiPrice ||
							  data?.[d]?.resellerPrice ||
							  data?.[d]?.price,
					validity: data?.[d]?.validity,
					allowance: `${data?.[d]?.allowance} ${data?.[d]?.size || ""}`,
					name: data?.[d]?.category?.categoryId,
					size: data?.[d]?.size,
				};
				if (data?.[d]?.category?.enabler !== "enable") {
					if (req?.user?.privilege === "superadmin") returnedData?.push(datum);
				} else {
					returnedData?.push(datum);
				}
			} else {
				if (data?.[d]?.category?.enabler !== "enable") {
					if (req?.user?.privilege === "superadmin")
						returnedData?.push(data?.[d]);
				} else {
					returnedData?.push(data?.[d]);
				}
			}
		}

		let { category, planId, network } = req?.query;
		if (category && category?.length > 0)
			returnedData = returnedData?.filter(item => {
				let thisName =
					req?.userAuth === "api" ? item?.name : item?.category?.categoryId;

				return thisName === category;
			});
		if (network && network?.length > 0)
			returnedData = returnedData?.filter(item => item?.network === network);
		if (planId && planId?.length > 0)
			returnedData = returnedData?.find(item => item?.planId === planId);

		let main = {
			msg: "Data plan successfully retrieved",
			data: returnedData,
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 60 * 5
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const addDataBundle = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let {
			price,
			resellerPrice,
			standalonePrice,
			topuserPrice,
			networkId,
			planId,
			biller,
			category,
			validity,
			allowance,
			provider_price,
			size,
			apiPrice,
			ringoGLPAY,
		} = req?.body;
		console.log({ body: req?.body });
		let errArr = [];

		let checkIdBiller = isValidObjectId(biller);
		if (!checkIdBiller)
			errArr.push({
				msg: "Invalid biller id",
				param: "biller",
			});
		if (checkIdBiller) {
			var findBiller = await BillerModel.findById(biller);

			if (!findBiller)
				errArr.push({
					msg: "Invalid biller id",
					param: "biller",
				});
		}

		let checkIdCategory = isValidObjectId(category);
		if (!checkIdCategory)
			errArr.push({
				msg: "Invalid category id",
				param: "category",
			});
		if (checkIdCategory) {
			var findCategory = await CategoryModel.findById(category);

			if (!findCategory)
				errArr.push({
					msg: "Invalid category id",
					param: "category",
				});
		}

		if (Number(price) <= 0)
			errArr.push({
				msg: "Invalid price, kindly double check",
				param: "price",
			});
		if (Number(provider_price) <= 0)
			errArr.push({
				msg: "Invalid provider_price, kindly double check",
				param: "provider_price",
			});
		if (apiPrice)
			if (Number(apiPrice) <= 0)
				errArr.push({
					msg: "Invalid api' price, kindly double check",
					param: "apiPrice",
				});
		if (resellerPrice)
			if (Number(resellerPrice) <= 0)
				errArr.push({
					msg: "Invalid resellers' price, kindly double check",
					param: "resellerPrice",
				});
		if (standalonePrice)
			if (Number(standalonePrice) <= 0)
				errArr.push({
					msg: "Invalid standalones' price, kindly double check",
					param: "standalonePrice",
				});
		if (topuserPrice)
			if (Number(topuserPrice) <= 0)
				errArr.push({
					msg: "Invalid topuser' price, kindly double check",
					param: "price",
				});

		if (size) {
			if (!sizes?.includes(size))
				errArr.push({
					msg: "Size type not valid",
					param: "size",
					suggestions: sizes,
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let nameType = "";
		if (findBiller?.billerId?.toLowerCase()?.includes("ringo")) {
			nameType = "ringo";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("smeplug")) {
			nameType = "smeplug";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("chosen")) {
			nameType = "chosen";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("rpi")) {
			nameType = "rpi";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("honourworld")) {
			nameType = "honourworld";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("husmo")) {
			nameType = "husmo";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("datastation")) {
			nameType = "datastation";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("kvdata")) {
			nameType = "kvdata";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("gladtidingsdata")) {
			nameType = "gladtidingsdata";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("geodnatechsub")) {
			nameType = "geodnatechsub";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("uzobestgsm")) {
			nameType = "uzobestgsm";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("rossytechs")) {
			nameType = "rossytechs";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("datamesolution")) {
			nameType = "datamesolution";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("starnuel")) {
			nameType = "starnuel";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("odisco")) {
			nameType = "odisco";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("maskawasub")) {
			nameType = "maskawasub";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("ogdams")) {
			nameType = "ogdams";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("uzobest")) {
			nameType = "uzobest";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("vtpass")) {
			nameType = "vtpass";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("teetop")) {
			nameType = "teetop";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("vickybest")) {
			nameType = "vickybest";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("kemtech")) {
			nameType = "kemtech";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("moavoxpay")) {
			nameType = "moavoxpay";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("clubkonnect")) {
			nameType = "clubkonnect";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("easyaccess")) {
			nameType = "easyaccess";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("frankeyconnect")) {
			nameType = "frankeyconnect";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("legitdataway")) {
			nameType = "legitdataway";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("salompay")) {
			nameType = "salompay";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("wapay")) {
			nameType = "wapay";
		}
		if (
			[
				"bello-ventures",
				"pearstelecom",
				"sirpdata",
				"fordlink",
				"mercyfound",
				"edivatelecomm",
			]?.includes(findBiller?.billerId?.toLowerCase())
		) {
			nameType = findBiller?.billerId?.toLowerCase();
		}

		if (!nameType)
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Service is not available at the moment, kindly check back later",
					param: "biller",
					details: "No biller available for this service",
				},
			]);

		if (
			![
				"datamesolution",
				"odisco",
				"starnuel",
				"easyaccess",
				"frankeyconnect",
				"legitdataway",
				"salompay",
				"wapay",
				"pearstelecom",
				"sirpdata",
				"edivatelecomm",
			]?.includes(nameType)
		)
			try {
				var resp = await axios.get(
						`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
							req?.headers.host
						}/api/v1/biller/${nameType}`,
						{
							headers: {
								"Authorization": req.header("Authorization"),
								"InApp": req?.header("Authorization"),
								"frontend-source": req?.header("frontend-source"),
							},
						}
					),
					data = resp?.data?.data?.data
						? resp?.data?.data?.data
						: resp?.data?.data
						? resp?.data?.data
						: resp?.data;
				let mainFind = [
					"chosen",
					"rpi",
					"husmo",
					"datastation",
					"datamesolution",
					"clubkonnect",
					"maskawasub",
					"rossytechs",
					"kvdata",
					"gladtidingsdata",
					"uzobestgsm",
					"geodnatechsub",
					"bello-ventures",
					"fordlink",
				]?.includes(nameType)
					? data?.all
					: data;
				var findData = mainFind?.find(
					item =>
						item?.networkId?.toString() === networkId?.toString() &&
						planId?.toString() === item?.planId?.toString()
				);
				if (!findData)
					errArr?.push({
						msg: "Data plan not found for the requested biller",
						param: "biller",
					});
			} catch (error) {
				console.log({ error });
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}
		else {
			let typer = findCategory?.categoryId?.includes("_")
				? findCategory?.categoryId?.slice(
						0,
						findCategory?.categoryId?.indexOf("_")
				  )
				: findCategory?.categoryId;
			var findData = {
				planId: planId || getUniquePasscode(3),
				networkId: networkId || typer,
				network: typer,
			};
		}

		let finder = {
			category,
			network: findData?.network,
			allowance:
				typeof allowance === "string" ? allowance?.toUpperCase() : allowance,
			validity: validity?.toUpperCase(),
		};
		if (size) {
			finder = {
				...finder,
				size: size?.toUpperCase(),
			};
		}
		let checkDPlan = await DataBundleModel.findOne(finder);

		if (checkDPlan)
			errArr?.push({
				msg: "Data plan exist for the requested category, validity and allowance",
				param: "planId",
			});

		let checkDP = await DataPriceModel.findOne({
			biller,
			providerNetworkId: networkId,
			providerPlanId: planId,
			category,
		});
		if (checkDP)
			errArr?.push({
				msg: "Data plan exist for the requested biller",
				param: "planId",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		try {
			do {
				let min = 1000,
					max = 1999;
				if (findData?.network === "GLO") {
					(min = 2000), (max = 2999);
				}
				if (findData?.network === "AIRTEL") {
					(min = 3000), (max = 3999);
				}
				if (findData?.network === "9MOBILE") {
					(min = 4000), (max = 4999);
				}
				if (findData?.network === "SMILE") {
					(min = 5000), (max = 5999);
				}
				if (findData?.network === "SPECTRANET") {
					(min = 6000), (max = 6999);
				}
				var newPlanId = randomInteger(min, max),
					checkPlanId = await DataBundleModel.findOne({ planId: newPlanId });
			} while (checkPlanId);
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message, "model");
		}

		let newDataPrice = new DataPriceModel({
			providerPlanId: findData?.planId,
			providerNetworkId: findData?.networkId,
			price,
			resellerPrice,
			standalonePrice,
			topuserPrice,
			biller,
			provider_price,
			apiPrice,
			category,
			ringoGLPAY:
				nameType === "ringo" && ringoGLPAY === "true" ? "true" : "false",
		});

		await newDataPrice?.save();

		let newData = new DataBundleModel({
			ringoGLPAY:
				nameType === "ringo" && ringoGLPAY === "true" ? "true" : "false",
			planId: newPlanId,
			providerPlanId: findData?.planId,
			providerNetworkId: findData?.networkId,
			network: findData?.network?.toUpperCase(),
			price,
			resellerPrice,
			standalonePrice,
			topuserPrice,
			category,
			biller,
			available: biller === findCategory?.biller?.toString() ? true : false,
			allowance:
				typeof allowance === "string" ? allowance?.toUpperCase() : allowance,
			validity: validity?.toUpperCase(),
			billerList: [{ biller, price: newDataPrice?._id }],
			provider_price,
			size: size?.toUpperCase(),
			apiPrice,
		});

		let categoryBiller = [...findCategory?.billerList, biller];

		await newData?.save();

		await CategoryModel?.findByIdAndUpdate(
			category,
			{
				billerList: [...new Set(categoryBiller.map(item => item.toString()))],
			},
			{ new: true }
		);

		await DataPriceModel.findByIdAndUpdate(
			newDataPrice?._id,
			{
				dataplan: newData?._id,
			},
			{ new: true }
		);

		let sendIt = await DataBundleModel.findById(newData?._id)
			.populate("category biller", "name categoryId billerId")
			.populate({
				path: "billerList",
				populate: {
					path: "price",
				},
			})
			.populate({
				path: "billerList",
				populate: {
					path: "biller",
					select: "name",
				},
			});

		// let newActivity = new ActivityModel({
		// 	user: req?.user?._id,
		// 	message: `created data plan ${allowance || ""}${size || ""} ${
		// 		validity || ""
		// 	} ${findCategory?.name} by ${findBiller?.name} `,
		// 	domain: req?.userDomain,
		// 	reference: newData?._id,
		// 	IdPath: "DataBundle",
		// 	data: newData,
		// 	deviceProperties: req?.deviceInfo,
		// });

		// await newActivity?.save();

		res.json({
			msg: `Data plan ${allowance || ""}${size || ""} ${validity || ""} ${
				findCategory?.name
			} by ${findBiller?.name} created successfully`,
			data: sendIt,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const editDataBundle = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { validity, allowance, enabler } = req?.body,
			{ id } = req?.params;

		let errArr = [];

		let checkId = isValidObjectId(id);
		if (!checkId)
			errArr.push({
				msg: "Invalid id",
				param: "id",
			});
		if (checkId) {
			var findId = await DataBundleModel.findById(id);

			if (!findId)
				errArr.push({
					msg: "Invalid id",
					param: "id",
				});
		}

		if (enabler) {
			let enableArr = ["enable", "disable"];
			if (!enableArr?.includes(enabler))
				errArr.push({
					msg: "Invalid enabler option, kindly double check",
					param: "enabler",
					suggestions: enableArr,
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await DataBundleModel.findByIdAndUpdate(
			id,
			{
				validity: validity ? validity?.toUpperCase() : findId?.validity,
				allowance: allowance ? allowance?.toUpperCase() : findId?.allowance,
				enabler: enabler ? enabler : findId?.enabler,
			},
			{ new: true }
		);

		let sendIt = await DataBundleModel.findById(id)
			.populate("category biller", "name categoryId billerId")
			.populate({
				path: "billerList",
				populate: {
					path: "price",
				},
			})
			.populate({
				path: "billerList",
				populate: {
					path: "biller",
					select: "name",
				},
			});

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `updated plan ${sendIt?.allowance ? sendIt?.allowance : ""}${
				sendIt?.size || ""
			} ${sendIt?.validity ? sendIt?.validity : ""} ${
				sendIt?.category?.name
			} by ${sendIt?.biller?.name} entries`,
			domain: req?.userDomain,
			reference: sendIt?._id,
			IdPath: "DataBundle",
			data: findId,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Data plan ${sendIt?.allowance ? sendIt?.allowance : ""}${
				sendIt?.size || ""
			} ${sendIt?.validity ? sendIt?.validity : ""} ${
				sendIt?.category?.name
			} by ${sendIt?.biller?.name} updated successfully`,
			data: sendIt,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const editDataBundlePrice = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let {
				price,
				topuserPrice,
				resellerPrice,
				provider_price,
				apiPrice,
				standalonePrice,
			} = req?.body,
			{ id } = req?.params;

		let errArr = [];

		let checkId = isValidObjectId(id);
		if (!checkId)
			errArr.push({
				msg: "Invalid id",
				param: "id",
			});
		if (checkId) {
			var findId = await DataPriceModel.findById(id).populate("biller");

			if (!findId)
				errArr.push({
					msg: "Invalid id",
					param: "id",
				});
		}

		if (Number(price) <= 0)
			errArr.push({
				msg: "Invalid price, kindly double check",
				param: "price",
			});
		if (Number(provider_price) <= 0)
			errArr.push({
				msg: "Invalid provider_price, kindly double check",
				param: "provider_price",
			});
		if (apiPrice)
			if (Number(apiPrice) <= 0)
				errArr.push({
					msg: "Invalid api' price, kindly double check",
					param: "apiPrice",
				});
		if (resellerPrice)
			if (Number(resellerPrice) <= 0)
				errArr.push({
					msg: "Invalid resellers' price, kindly double check",
					param: "resellerPrice",
				});
		if (standalonePrice)
			if (Number(standalonePrice) <= 0)
				errArr.push({
					msg: "Invalid standalones' price, kindly double check",
					param: "standalonePrice",
				});
		if (topuserPrice)
			if (Number(topuserPrice) <= 0)
				errArr.push({
					msg: "Invalid topuser' price, kindly double check",
					param: "price",
				});

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let dataPlan = await DataBundleModel.findById(findId?.dataplan);
		// console.log({ dataPlan, findId });
		if (findId?.biller?._id?.toString() === dataPlan?.biller?.toString()) {
			await DataBundleModel.findByIdAndUpdate(
				findId?.dataplan,
				{
					price: price || dataPlan?.price,
					resellerPrice: resellerPrice || dataPlan?.resellerPrice,
					standalonePrice: standalonePrice || dataPlan?.standalonePrice,
					apiPrice: apiPrice || dataPlan?.apiPrice,
					topuserPrice: topuserPrice || dataPlan?.topuserPrice,
					provider_price: provider_price || dataPlan?.provider_price,
				},
				{ new: true }
			);
			if (
				[
					"datamesolution",
					"odisco",
					"starnuel",
					"easyaccess",
					"frankeyconnect",
					"legitdataway",
					"salompay",
					"wapay",
					"pearstelecom",
					"edivatelecomm",
				]?.includes(findId?.biller?.billerId)
			) {
				await DataBundleModel.findByIdAndUpdate(
					findId?.dataplan,
					{
						providerPlanId: planId || dataPlan?.providerPlanId,
						providerNetworkId: networkId || dataPlan?.providerNetworkId,
					},
					{ new: true }
				);
			}
		}

		await DataPriceModel.findByIdAndUpdate(
			id,
			{
				price: price || findId?.price,
				resellerPrice: resellerPrice || findId?.resellerPrice,
				standalonePrice: standalonePrice || findId?.standalonePrice,
				apiPrice: apiPrice || findId?.apiPrice,
				topuserPrice: topuserPrice || findId?.topuserPrice,
				provider_price: provider_price || findId?.provider_price,
			},
			{ new: true }
		);
		if (
			[
				"datamesolution",
				"odisco",
				"starnuel",
				"easyaccess",
				"frankeyconnect",
				"legitdataway",
				"salompay",
				"wapay",
				"pearstelecom",
				"edivatelecomm",
			]?.includes(findId?.biller?.billerId)
		) {
			await DataPriceModel.findByIdAndUpdate(
				id,
				{
					providerPlanId: planId || findId?.providerPlanId,
					providerNetworkId: networkId || findId?.providerNetworkId,
				},
				{ new: true }
			);
		}

		let sendIt = await DataBundleModel.findById(findId?.dataplan)
			.populate("category biller", "name categoryId billerId")
			.populate({
				path: "billerList",
				populate: {
					path: "price",
				},
			})
			.populate({
				path: "billerList",
				populate: {
					path: "biller",
					select: "name",
				},
			});

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `updated price ${sendIt?.allowance ? sendIt?.allowance : ""} ${
				sendIt?.validity ? sendIt?.validity : ""
			} ${sendIt?.category?.name} by ${findId?.biller?.name} entries`,
			domain: req?.userDomain,
			reference: sendIt?._id,
			IdPath: "DataPrice",
			data: findId,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Data price ${sendIt?.allowance ? sendIt?.allowance : ""} ${
				sendIt?.validity ? sendIt?.validity : ""
			} ${sendIt?.category?.name} by ${
				findId?.biller?.name
			} updated successfully`,
			data: sendIt,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteDataBundle = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { id } = req?.params;

		let errArr = [];

		let checkId = isValidObjectId(id);
		if (!checkId)
			errArr.push({
				msg: "Invalid id",
				param: "id",
			});
		if (checkId) {
			var findId = await DataBundleModel.findById(id).populate(
				"category biller"
			);

			if (!findId)
				errArr.push({
					msg: "Invalid id",
					param: "id",
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await DataPriceModel.deleteMany({ dataplan: id }, { new: true });

		await DataBundleModel.findByIdAndDelete(id, { new: true });

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `deleted plan ${findId?.allowance ? findId?.allowance : ""} ${
				findId?.validity ? findId?.validity : ""
			} ${findId?.category?.name} by ${findId?.biller?.name}`,
			domain: req?.userDomain,
			reference: findId?._id,
			IdPath: "DataBundle",
			data: findId,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Data plan ${findId?.allowance ? findId?.allowance : ""} ${
				findId?.validity ? findId?.validity : ""
			} ${findId?.category?.name} by ${
				findId?.biller?.name
			} deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getNewSerialNo = async (res, model, category, deepRoot, param) => {
	try {
		// var userInit = await model.find(deepRoot ? deepRoot : {})?.countDocuments();
		// let maxSerial =
		// 	userInit.length > 0
		// 		? userInit.map(
		// 				item =>
		// 					category === item?.[`${param}`].substring(0, category.length) &&
		// 					Number(
		// 						item?.[`${param}`].slice(
		// 							category.length + 1,
		// 							item?.[`${param}`]?.lastIndexOf("|")
		// 						)
		// 					)
		// 		  )
		// 		: [];
		// let initSerial =
		// 	maxSerial.length === 0 ? 0 : Math.max(...maxSerial.map(item => item));
		// let finalSerial = initSerial + 1;
		// let finalSerial = userInit + 1;
		let finalSerial = getUniquePasscode(4);

		if (finalSerial <= 9) {
			return `${category}|0${finalSerial}|${moment().format(
				"YYYYMMDDHHmmssASSS"
			)}_${getUniquePasscode(5, "a")?.toUpperCase()}`;
		} else {
			return `${category}|${finalSerial}|${moment().format(
				"YYYYMMDDHHmmssASSS"
			)}_${getUniquePasscode(5, "a")?.toUpperCase()}`;
		}
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, path: "server" }],
		});
	}
};

export const getSerialNo = async (res, model, category, deepRoot) => {
	try {
		// var userInit = await model.find(deepRoot ? deepRoot : {})?.countDocuments();
		// let maxSerial =
		// 	userInit.length > 0
		// 		? userInit.map(
		// 				item =>
		// 					category === item?.item_id?.substring(0, category?.length) &&
		// 					Number(
		// 						item?.item_id.slice(
		// 							category?.length + 1,
		// 							item?.item_id?.lastIndexOf("|")
		// 						)
		// 					)
		// 		  )
		// 		: [];
		// let initSerial =
		// 	maxSerial.length === 0 ? 0 : Math.max(...maxSerial.map(item => item));
		// let finalSerial = initSerial + 1;
		// let finalSerial = userInit + 1;
		let finalSerial = getUniquePasscode(4);

		if (finalSerial <= 9) {
			return `${category}|0${finalSerial}|${moment().format(
				"YYYYMMDDHHmmssASSS"
			)}_${getUniquePasscode(5, "a")?.toUpperCase()}`;
		} else {
			return `${category}|${finalSerial}|${moment().format(
				"YYYYMMDDHHmmssASSS"
			)}_${getUniquePasscode(5, "a")?.toUpperCase()}`;
		}
	} catch (error) {
		console.log(error.message);
		return res?.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, path: "server" }],
		});
	}
};

const randomInteger = (min, max) => {
	return Math.floor(Math.random() * (max - min)) + min;
};

export const buyDataBundle = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();

		if (req?.user?.privilege !== "superadmin")
			if (usecase?.[0]?.data !== "enable")
				return ErrorResponse(
					res,
					400,
					"This service is currently not available, please try again later",
					"data"
				);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { phone, planId, network, pin, apiRefId, callbackUrl } = req?.body;

		var findPlanId = await DataBundleModel.findOne({
			planId: planId?.toString(),
			network: network === "SMILE" ? "SMILE-DIRECT" : network?.toUpperCase(),
		}).populate("category biller");

		if (!findPlanId)
			return ErrorResponse(
				res,
				400,
				"Plan Id not found, kindly double check",
				"planId"
			);

		if (req?.user?.privilege !== "superadmin")
			if (!findPlanId?.available)
				return ErrorResponse(
					res,
					400,
					"Plan Id not available at the moment, kindly check back later",
					"planId"
				);

		if (req?.user?.privilege !== "superadmin")
			if (findPlanId?.enabler !== "enable")
				return ErrorResponse(
					res,
					400,
					"Service is not available at the moment, kindly check back later",
					"planId"
				);
		let checkAvailability = await CategoryModel.findById(
			findPlanId?.category?._id
				? findPlanId?.category?._id
				: findPlanId?.category
		);

		if (req?.user?.privilege !== "superadmin")
			if (checkAvailability?.enabler !== "enable")
				return ErrorResponse(
					res,
					400,
					"Service is not available at the moment, kindly check back later",
					"category"
				);

		let findRef = await BlacklistModel.findOne({
			reference: phone,
			type: "telephone",
		});

		if (findRef)
			return ErrorResponse(
				res,
				400,
				"You cannot buy this product; please contact support for assistance.",
				"reference"
			);

		if (req?.deviceInfo) {
			let devInfo = req?.deviceInfo;
			if (
				devInfo?.os?.name?.toLowerCase()?.includes("gnu/linux") &&
				devInfo?.client?.name?.toLowerCase()?.includes("firefox") &&
				devInfo?.device?.type?.toLowerCase()?.includes("desktop")
			) {
				return ErrorResponse(
					res,
					400,
					"You cannot buy this product; please contact support for assistance.",
					"reference"
				);
			}
		}

		console.log({ body: req?.body });

		if (usecase?.[0]?.duplicateTransactionTimerStatus === "enable") {
			if (req?.userAuth !== "api") {
				let checkUser = currentUsers?.find(
					it => it?.user?.toString() === req?.user?._id?.toString()
				);

				if (checkUser)
					return ErrorResponse(
						res,
						400,
						`Possible duplicate transaction, please try again later`,
						"timer"
					);

				currentUsers = [
					...currentUsers,
					{ user: req?.user?._id?.toString(), time: new Date() },
				];
			}

			let timer = usecase?.[0]?.duplicateTransactionTimer || 3;
			let todayInit = moment(moment().subtract(timer, "minutes"));
			let dateInit = todayInit.toISOString();

			let checker = {
				user: req?.user?._id,
				type: "data",
				createdAt: {
					$gte: dateInit,
				},
				channel: req?.userAuth,
			};
			if (req?.userAuth === "api") {
				checker = {
					...checker,
					"properties.phone": phone?.toString()?.split(" ")?.join(""),
					"properties.network": network,
					"properties.planId": findPlanId?.providerPlanId,
				};
			} else {
				checker = {
					...checker,
					"deviceProperties.ip": req?.deviceInfo?.ip,
				};
			}

			let findTransInit = await TransactionModel.find(checker);

			if (findTransInit?.length > 0) {
				let newTimer = timer * 60,
					initOne = newTimer % 60,
					initTwo = Math.floor(newTimer / 60);
				let newTimer2 = (1 + timer) * 60,
					init2One = newTimer2 % 60,
					init2Two = Math.floor(newTimer2 / 60);

				return ErrorResponse(
					res,
					400,
					`Possible duplicate transaction, please try again in ${
						initTwo ? `${initTwo}m` : ``
					}${initOne ? `${initTwo ? ":" : ""}${initOne}s` : ``}-${
						init2Two ? `${init2Two}m` : ``
					}${init2One ? `${init2Two ? ":" : ""}${init2One}s` : ``} time`,
					"timer"
				);
			}
		}

		var wallet = await WalletModel.findOne({ user: req?.user?._id }),
			factorPrice = findPlanId?.price;

		if (req?.userAuth !== "api") {
			if (wallet?.wallet_pin) {
				if (!pin)
					return ErrorResponse(
						res,
						400,
						"Wallet transaction pin required",
						"wallet_pin"
					);
				let isMatch = await bcrypt.compare(pin, wallet?.wallet_pin);
				if (!isMatch)
					return ErrorResponse(res, 400, "Invalid wallet pin", "wallet_pin");
			}
		}

		if (
			req?.user?.privilege === "standalone" &&
			Number(findPlanId?.standalonePrice) > 0
		)
			factorPrice = Number(findPlanId?.standalonePrice);
		if (
			req?.user?.privilege === "reseller" &&
			Number(findPlanId?.resellerPrice) > 0
		)
			factorPrice = Number(findPlanId?.resellerPrice);
		if (req?.user?.privilege === "reseller")
			if (req?.userAuth === "api" && findPlanId?.apiPrice)
				factorPrice = Number(findPlanId?.apiPrice);
		if (
			req?.user?.privilege === "topuser" &&
			Number(findPlanId?.topuserPrice) > 0
		)
			factorPrice = Number(findPlanId?.topuserPrice);
		if (
			req?.user?.privilege === "superadmin" &&
			Number(findPlanId?.topuserPrice) > 0
		)
			factorPrice = Number(findPlanId?.topuserPrice);

		let today = moment(moment().subtract(24, "hours"));
		let date = today.toISOString();

		try {
			var item_id = await getSerialNo(res, TransactionModel, "TN|D", {
				user: req?.user?._id,
				type: "data",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let nameType = "",
			resBuy,
			tempResBuy,
			dataRes;
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("ringo")) {
			nameType = "ringo";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("honourworld")) {
			nameType = "honourworld";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("husmo")) {
			nameType = "husmo";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("datastation")) {
			nameType = "datastation";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("kvdata")) {
			nameType = "kvdata";
		}
		if (
			findPlanId?.biller?.billerId?.toLowerCase()?.includes("gladtidingsdata")
		) {
			nameType = "gladtidingsdata";
		}
		if (
			findPlanId?.biller?.billerId?.toLowerCase()?.includes("geodnatechsub")
		) {
			nameType = "geodnatechsub";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("uzobestgsm")) {
			nameType = "uzobestgsm";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("rossytechs")) {
			nameType = "rossytechs";
		}
		if (
			findPlanId?.biller?.billerId?.toLowerCase()?.includes("datamesolution")
		) {
			nameType = "datamesolution";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("odisco")) {
			nameType = "odisco";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("starnuel")) {
			nameType = "starnuel";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("maskawasub")) {
			nameType = "maskawasub";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("vtpass")) {
			nameType = "vtpass";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("teetop")) {
			nameType = "teetop";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("vickybest")) {
			nameType = "vickybest";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("moavoxpay")) {
			nameType = "moavoxpay";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("kemtech")) {
			nameType = "kemtech";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("clubkonnect")) {
			nameType = "clubkonnect";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("easyaccess")) {
			nameType = "easyaccess";
		}
		if (
			findPlanId?.biller?.billerId?.toLowerCase()?.includes("frankeyconnect")
		) {
			nameType = "frankeyconnect";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("legitdataway")) {
			nameType = "legitdataway";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("salompay")) {
			nameType = "salompay";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("wapay")) {
			nameType = "wapay";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("uzobest")) {
			nameType = "uzobest";
		}
		if (
			[
				"bello-ventures",
				"pearstelecom",
				"sirpdata",
				"fordlink",
				"mercyfound",
				"edivatelecomm",
			]?.includes(findPlanId?.biller?.billerId?.toLowerCase())
		) {
			nameType = findPlanId?.biller?.billerId?.toLowerCase();
		}

		if (!nameType)
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Service is not available at the moment, kindly check back later",
					param: "biller",
					details: "No biller available for this service",
				},
			]);

		let activeDuplicate = "true";

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0],
			agentAccountName =
				envAlt?.agentAccountName || process.env.AGENT_ACCOUNT_NAME;

		if (
			[
				"Vickybest Telecom",
				"Yema Telecom",
				"Mel Data Services",
				"Teetop Digitals",
				"TEETOP DIGITALS",
				"Vee's Telecom",
				"Bliz",
				"Allbrite Digitals",
				"Noney Data Plug",
				"Rosezee Telecom",
				// "Durable Telecommunications",
				"MySub",
				"M.O Data Plug",
				"ALLAHU LATEEF INTEGRATED SERVICES LIMITED",
				"Giwa Digital",
				"QuickTopUp Telecom",
				"OG DATA",
			]?.includes(agentAccountName)
		)
			activeDuplicate = "false";

		if (activeDuplicate === "true") {
			let timerP = usecase?.[0]?.duplicateTransactionTimer || 1;
			let todayInitP = moment(moment().subtract(timerP, "minutes"));
			let dateInitP = todayInitP.toISOString();
			let checker2 = {
				user: req?.user?._id,
				createdAt: {
					$gte: dateInitP,
				},
			};
			let findTransPendingInit = await PendingTransactionModel.find(checker2);
			if (findTransPendingInit?.length > 0) {
				let newTimer = timerP * 60,
					initOne = newTimer % 60,
					initTwo = Math.floor(newTimer / 60);
				let newTimer2 = (1 + timerP) * 60,
					init2One = newTimer2 % 60,
					init2Two = Math.floor(newTimer2 / 60);

				return ErrorResponse(
					res,
					400,
					`Possible duplicate active transaction, please try again in ${
						initTwo ? `${initTwo}m` : ``
					}${initOne ? `${initTwo ? ":" : ""}${initOne}s` : ``}-${
						init2Two ? `${init2Two}m` : ``
					}${init2One ? `${init2Two ? ":" : ""}${init2One}s` : ``} time`,
					"timer"
				);
			}
			var newPendingTransaction = new PendingTransactionModel({
				item_id,
				user: req?.user?._id,
				provider: nameType,
				type: "data",
				deviceProperties: req?.deviceInfo,
				properties: {
					phone: phone?.toString()?.split(" ")?.join(""),
					network,
					amount: 100,
				},
				amount: 100,
				reference: getUniquePasscode(10),
				statusText: "pending",
				description: `${network} Data purchase of NGN ${numberWithCommas(
					Number(100).toFixed(2)
				)} for ${phone?.toString()?.split(" ")?.join("")}`,
				domain: req?.userDomain,
				channel: req?.userAuth,
				prevBalance: Number(200),
				balance: Number(200) - Number(100),
				transactionType: findPlanId?.categoryId,
			});
			newPendingTransaction?.save();
		}

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});

		var volume;

		if (findPlanId?.size === "GB") volume = findPlanId?.allowance;
		else if (findPlanId?.size === "MB") volume = findPlanId?.allowance / 1000;
		else if (findPlanId?.size === "TB") volume = findPlanId?.allowance * 1000;

		var findCgWallet = await CgBalanceModel.findOne({
				user: req?.user?._id,
				category: findPlanId?.category?._id,
				// network: findPlanId?.network?._id,
				volume: { $gte: Number(volume) },
			}),
			walletType = "MAIN_WALLET";
		// console.log({ findCgWallet, volume, findPlanId });
		// return res.json({ msg: "Done", data: findCgWallet });
		if (findCgWallet && req?.userDomain === "live") walletType = "CG_WALLET";

		if (walletType === "MAIN_WALLET") {
			if (req?.userDomain === "test") {
				if (Number(factorPrice) > Number(wallet?.test_available))
					return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
			}

			if (req?.userDomain === "live") {
				if (Number(factorPrice) > Number(wallet?.available))
					return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
			}
		}

		var debitWallet =
			req?.userDomain === "test" ? wallet?.test_available : wallet?.available;

		if (nameType === "uzobest") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "uzobest", $options: "i" },
			});
			try {
				var resp = await axios.get(
					"https://uzobestgsm.ng/api/v1/user_balance",
					{
						headers: {
							Authorization: tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.UZOBEST_KEY,
						},
					}
				);

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error.message,
				});
			}

			if (Number(data?.balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						path: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: !req?.user?.isAdmin
								? ""
								: "Insufficient fund on uzobest account",
					},
				]);
		}

		let frankeyconnectToken;
		if (nameType === "frankeyconnect") {
			console.log("here", { headers: req?.headers });

			try {
				var resp = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/biller/frankeyconnect/token`,
					{
						headers: {
							"Authorization": req.header("Authorization"),
							"InApp": req?.header("Authorization"),
							"frontend-source": req?.header("frontend-source"),
						},
					}
				);
				// console.log({ resp: resp?.data });

				frankeyconnectToken = resp?.data?.data || resp?.data;
			} catch (error) {
				console.log({ error });
			}

			try {
				var resp = await axios.get("https://frankeyconnect.com/api/user", {
					headers: {
						Authorization: `Token ${frankeyconnectToken}`,
					},
				});

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message, {
					nameType,
					error: error?.response?.data,
					// config: error?.response,
				});
				return res.status(400).json({
					error: [
						{
							msg: error?.response?.data?.message || error.message,
						},
					],
				});
			}

			if (Number(data?.balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on frankeyconnect account",
					},
				]);
		}

		let legitdatawayToken;
		if (["pearstelecom", "legitdataway"]?.includes(nameType)) {
			try {
				var resp = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/biller/${nameType}/balance`,
					{
						headers: {
							"Authorization": req.header("Authorization"),
							"InApp": req?.header("Authorization"),
							"frontend-source": req?.header("frontend-source"),
						},
					}
				);
				// console.log({ resp: resp?.data });

				legitdatawayToken = resp?.data?.data || resp?.data;
			} catch (error) {
				console.log({ error });
			}

			if (Number(legitdatawayToken?.balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: `Insufficient fund on ${nameType} account`,
					},
				]);
		}

		let salompayToken;
		if (["wapay", "salompay", "edivatelecomm"]?.includes(nameType)) {
			try {
				var resp = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/biller/${nameType}/balance`,
					{
						headers: {
							"Authorization": req.header("Authorization"),
							"InApp": req?.header("Authorization"),
							"frontend-source": req?.header("frontend-source"),
						},
					}
				);
				// console.log({ resp: resp?.data });

				salompayToken = resp?.data?.data || resp?.data;
			} catch (error) {
				console.log({ error });
			}

			if (
				Number(salompayToken?.balance?.replace(/,/g, "")) < Number(factorPrice)
			)
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: `Insufficient fund on ${nameType} account`,
					},
				]);
		}

		if (nameType === "easyaccess") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "easyaccess", $options: "i" },
			});
			try {
				var resp = await axios.get(
					`https://easyaccess.com.ng/api/wallet_balance.php`,
					{
						headers: {
							AuthorizationToken: tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.EASYACCESS_KEY,
						},
					}
				);

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on easyaccess account",
					},
				]);
		}

		if (nameType === "sirpdata") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "sirpdata", $options: "i" },
			});
			try {
				var resp = await axios.get("https://sirpdata.com/api/balance", {
					headers: {
						Authentication: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.SIRPDATA_KEY
						}`,
					},
				});

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.description?.balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on sirpdata account",
					},
				]);
		}

		if (nameType === "husmo") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "husmo", $options: "i" },
			});
			try {
				var resp = await axios.get("https://husmodataapi.com/api/user", {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.HUSMODATA_KEY
						}`,
					},
				});

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.user?.wallet_balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on husmo account",
					},
				]);
		}

		if (nameType === "maskawasub") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "maskawasub", $options: "i" },
			});
			try {
				var resp = await axios.get("https://maskawasub.com/api/user", {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.MASKAWASUB_KEY
						}`,
					},
				});

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.user?.wallet_balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on maskawasub account",
					},
				]);
		}

		if (nameType === "datamesolution") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "datamesolution", $options: "i" },
			});
			try {
				var resp = await axios.get("https://datamesolution.com/api/user", {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.DATAMESOLUTION_KEY
						}`,
					},
				});

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.user?.wallet_balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on datamesolution account",
					},
				]);
		}
		console.log({ envAlt, envAltMain });

		if (
			[
				"kvdata",
				"datastation",
				"gladtidingsdata",
				"uzobestgsm",
				"geodnatechsub",
				"bello-ventures",
				"fordlink",
			]?.includes(nameType)
		) {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: nameType, $options: "i" },
			});
			try {
				var resp = await axios.get(
					nameType === "datastation"
						? `${
								envAlt?.datastationUrl ||
								process.env.DATASTATION_URL ||
								"https://datastation.com.ng"
						  }/api/user`
						: nameType === "kvdata"
						? `https://kvdata.net/api/user`
						: nameType === "gladtidingsdata"
						? `https://gladtidingsdata.com/api/user`
						: nameType === "geodnatechsub"
						? `https://geodnatechsub.com/api/user`
						: nameType === "bello-ventures"
						? `https://bello-ventures.com/api/user`
						: nameType === "fordlink"
						? `https://fordlink.net/api/user`
						: nameType === "uzobestgsm"
						? `https://uzobestgsm.com/api/user`
						: "",
					{
						headers: {
							Authorization:
								nameType === "datastation"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.DATASTATION_KEY
									  }`
									: nameType === "kvdata"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.KVDATA_KEY
									  }`
									: nameType === "gladtidingsdata"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.GLADTIDINGSDATA_KEY
									  }`
									: nameType === "geodnatechsub"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.GEODNATECHSUB_KEY
									  }`
									: nameType === "bello-ventures"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.BELLO_KEY
									  }`
									: nameType === "fordlink"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.FORDLINK_KEY
									  }`
									: nameType === "uzobestgsm"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.UZOBESTGSM_KEY
									  }`
									: "",
						},
					}
				);

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message, "hi here");
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.user?.wallet_balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: `Insufficient fund on ${nameType} account`,
					},
				]);
		}

		if (nameType === "rossytechs") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "rossytechs", $options: "i" },
			});
			try {
				var resp = await axios.get(`https://rossytechs.com/api/user`, {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.ROSSYTECHS_KEY
						}`,
					},
				});

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.user?.wallet_balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on rossytechs account",
					},
				]);
		}

		if (nameType === "clubkonnect") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "clubkonnect", $options: "i" },
			});
			try {
				var resp = await axios.get(
					`https://www.nellobytesystems.com/APIWalletBalanceV1.asp?UserID=${
						tokenBiller?.apiKey || process.env.CLUBKONNECT_USERID
					}&APIKey=${
						tokenBiller?.secondApiKey || process.env.CLUBKONNECT_API_KEY
					}`
				);

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on husmo account",
					},
				]);
		}

		if (nameType === "vtpass") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "vtpass", $options: "i" },
			});

			try {
				let url =
					process.env?.MY_ENV === "production"
						? `https://vtpass.com/api/balance`
						: `https://sandbox.vtpass.com/api/balance`;
				var resp = await axios.get(url, {
						headers: {
							"api-key": `${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.VTPASS_KEY
							}`,
							"public-key": `${
								tokenBiller?.thirdApiKey
									? tokenBiller?.thirdApiKey
									: process.env.VTPASS_PUBLIC_KEY
							}`,
						},
					}),
					data = resp?.data?.contents;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on vtpass account",
					},
				]);
		}

		if (nameType === "ringo") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "ringo", $options: "i" },
			});

			try {
				var resp = await axios.post(
					"https://www.api.ringo.ng/api/agent/p2",
					{
						serviceCode: "INFO",
					},
					{
						headers: {
							email: `${
								tokenBiller?.email
									? tokenBiller?.email
									: process.env.RINGO_EMAIL
							}`,
							password: `${
								tokenBiller?.password
									? tokenBiller?.password
									: process.env.RINGO_PASSWORD
							}`,
						},
					}
				);
				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (Number(data?.wallet?.wallet?.balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						path: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: !req?.user?.isAdmin
								? ""
								: "Insufficient fund on ringo account",
					},
				]);
		}

		if (walletType === "CG_WALLET" && req?.userDomain === "live") {
			let update1 = {
				$inc: {
					volume: -Number(volume),
				},
			};
			await CgBalanceModel.findByIdAndUpdate(findCgWallet?._id, update1, {
				new: true,
			});
		} else {
			let update1 =
				req?.userDomain === "test"
					? { $inc: { test_available: -Number(factorPrice) } }
					: { $inc: { available: -Number(factorPrice) } };
			await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1, {
				new: true,
			});
		}

		if (req?.userDomain === "live") {
			if (nameType === "ogdams") {
				try {
					resBuy = await axios.post(
						`https://simhosting.ogdams.ng/api/v1/vend/data`,
						{
							phoneNumber: phone?.toString()?.split(" ")?.join(""),
							networkId: findPlanId?.providerNetworkId,
							planId: findPlanId?.providerPlanId,
						},
						{
							headers: {
								Authorization: `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.OGDAMS_KEY
								}`,
							},
						}
					);
					console.log({ data: resBuy?.data }, nameType);
					dataRes = {
						code:
							resBuy?.data?.code === 200
								? 200
								: resBuy?.data?.code === 424
								? 300
								: 400,
						reference: resBuy?.data?.data?.ref,
						msg: resBuy?.data?.data?.msg,
					};
				} catch (error) {
					if (walletType === "CG_WALLET" && req?.userDomain === "live") {
						findCgWallet = await CgBalanceModel.findOne({
							user: req?.user?._id,
							category: findPlanId?.category?._id,
							// network: findPlanId?.network?._id,
						});
						let update1 = {
							$inc: {
								volume: Number(volume),
							},
						};
						await CgBalanceModel.findByIdAndUpdate(findCgWallet?._id, update1, {
							new: true,
						});
					} else {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
					}
					let resErr = error.response?.data;
					var newTransactionFailed = new TransactionModel({
						item_id,
						transactionType: findPlanId?.category?.categoryId,
						user: req?.user?._id,
						type: "data",
						deviceProperties: req?.deviceInfo,
						properties: {
							phone: phone?.toString()?.split(" ")?.join(""),
							network: findPlanId?.category?.categoryId?.includes("_")
								? findPlanId?.category?.categoryId?.slice(
										0,
										findPlanId?.category?.categoryId?.indexOf("_")
								  )
								: findPlanId?.category?.categoryId,
							planId: findPlanId?.providerPlanId,
							amount: factorPrice,
							resData: resErr,
							dataRes: {
								code: resErr?.code === 424 ? 300 : 400,
								reference: resErr?.data?.ref,
								msg: resErr?.data?.msg,
							},
						},
						code: resErr?.code === 424 ? 300 : 400,
						amount: factorPrice,
						domain: req?.userDomain,
						channel: req?.userAuth,
						prevBalance:
							req?.userDomain === "test"
								? wallet?.test_available
								: wallet?.available,
						balance:
							req?.userDomain === "test"
								? wallet?.test_available
								: wallet?.available,
						status: false,
						reference: resErr?.reference
							? resErr?.reference
							: getUniquePasscode(10),
						statusText: resErr?.data?.msg ? resErr?.data?.msg : "failed",
						description: `${
							findPlanId?.network
						} Data purchase of NGN ${factorPrice} for ${phone
							?.split(" ")
							?.join("")} | ${findPlanId?.validity} | ${findPlanId?.allowance}`,
						provider: nameType,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					console.log({ errorAPI: resErr }, "data", nameType);
					let er = resErr?.data?.msg ? resErr?.data?.msg : error?.message;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: newTransactionFailed?.code,
						reference: item_id,
						error: [
							{
								param: `data-${nameType}`,
								msg:
									er === "Server Error" || er?.includes("getaddrinfo")
										? `Service currently unavailable, try again later.${
												req?.user?.isAdmin
													? ` ${nameType?.toUpperCase()} returned ${er}`
													: ""
										  }`
										: er,
							},
						],
					});
				}
			}

			if (nameType === "clubkonnect") {
				let tokenBiller = await BillerModel.findOne({
					billerId: { $regex: "clubkonnect", $options: "i" },
				});
				try {
					resBuy = await axios.get(
						`https://www.nellobytesystems.com/APIDatabundleV1.asp?UserID=${
							tokenBiller?.apiKey || process.env.CLUBKONNECT_USERID
						}&APIKey=${
							tokenBiller?.secondApiKey || process.env.CLUBKONNECT_API_KEY
						}&MobileNetwork=${findPlanId?.providerNetworkId}&DataPlan=${
							findPlanId?.providerPlanId
						}&MobileNumber=${phone?.toString()?.split(" ")?.join("")}${
							envAlt?.clubkonnectCallbackUrl || process.env.CLUBKONNECT_CALLBACK
								? `&CallBackURL=${
										envAlt?.clubkonnectCallbackUrl ||
										process.env.CLUBKONNECT_CALLBACK
								  }`
								: ""
						}&RequestID=${item_id}`
					);

					var data = resBuy?.data?.data ? resBuy?.data?.data : resBuy?.data;
					dataRes = {
						code: data?.status === "ORDER_RECEIVED" ? 400 : 300,
						message: data?.status,
						msg: data?.status,
						reference: data?.orderid,
					};
					console.log({ data, dataRes, resBuy: resBuy?.data });
					if (data?.status !== "ORDER_RECEIVED") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};

							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({
							// 	user: req?.user?._id,
							// });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							transactionType: findPlanId?.category?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: dataRes?.reference || item_id,
							statusText: dataRes?.message || "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: dataRes?.code,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = resBuy?.data?.status;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									param: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				} catch (error) {
					let resErr = error?.response?.data,
						code = resErr?.status === "ORDER_RECEIVED" ? 400 : 300;

					if (code === 300) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}

						dataRes = {
							code: resErr?.status === "ORDER_RECEIVED" ? 400 : 300,
							reference: resErr?.orderid,
							message: resErr?.status || "failed",
							msg: resErr?.status || "failed",
						};

						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							transactionType: findPlanId?.category?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: dataRes?.reference || item_id,
							statusText: dataRes?.message || "failed",
							code: dataRes?.code || 300,
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.status || error?.message || error;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = dataRes;
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (
				[
					"chosen",
					"rpi",
					"husmo",
					"datastation",
					"datamesolution",
					"maskawasub",
					"rossytechs",
					"kvdata",
					"gladtidingsdata",
					"uzobestgsm",
					"geodnatechsub",
					"bello-ventures",
					"fordlink",
				]?.includes(nameType)
			) {
				try {
					resBuy = await axios.post(
						nameType === "chosen"
							? `https://thechosendata.com/api/data/`
							: nameType === "husmo"
							? `https://husmodataapi.com/api/data/`
							: nameType === "datastation"
							? `${
									envAlt?.datastationUrl ||
									process.env.DATASTATION_URL ||
									"https://datastation.com.ng"
							  }/api/data/`
							: nameType === "datamesolution"
							? `https://datamesolution.com/api/data/`
							: nameType === "kvdata"
							? `https://kvdata.net/api/data/`
							: nameType === "gladtidingsdata"
							? `https://gladtidingsdata.com/api/data/`
							: nameType === "geodnatechsub"
							? `https://geodnatechsub.com/api/data/`
							: nameType === "bello-ventures"
							? `https://bello-ventures.com/api/data/`
							: nameType === "fordlink"
							? `https://fordlink.net/api/data/`
							: nameType === "uzobestgsm"
							? `https://uzobestgsm.com/api/data/`
							: nameType === "rossytechs"
							? `https://rossytechs.com/api/data/`
							: nameType === "maskawasub"
							? `https://maskawasub.com/api/data/`
							: `https://www.rpidatang.com/api/data/`,
						{
							mobile_number: phone?.toString()?.split(" ")?.join(""),
							network: findPlanId?.providerNetworkId,
							plan: findPlanId?.providerPlanId,
							Ported_number: true,
						},
						{
							headers: {
								Authorization:
									nameType === "chosen"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.CHOOSENDATA_KEY
										  }`
										: nameType === "husmo"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.HUSMODATA_KEY
										  }`
										: nameType === "datastation"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.DATASTATION_KEY
										  }`
										: nameType === "kvdata"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.KVDATA_KEY
										  }`
										: nameType === "gladtidingsdata"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.GLADTIDINGSDATA_KEY
										  }`
										: nameType === "geodnatechsub"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.GEODNATECHSUB_KEY
										  }`
										: nameType === "bello-ventures"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.BELLO_KEY
										  }`
										: nameType === "fordlink"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.FORDLINK_KEY
										  }`
										: nameType === "uzobestgsm"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.UZOBESTGSM_KEY
										  }`
										: nameType === "rossytechs"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.ROSSYTECHS_KEY
										  }`
										: nameType === "datamesolution"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.DATAMESOLUTION_KEY
										  }`
										: nameType === "maskawasub"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.MASKAWASUB_KEY
										  }`
										: `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.RPIDATA_KEY
										  }`,
							},
						}
					);
					let message = resBuy?.data?.api_response?.split(". ");
					dataRes = {
						code:
							resBuy?.data?.Status?.toLowerCase() === "successful"
								? 200
								: ["pending", "processing"]?.includes(
										resBuy?.data?.Status?.toLowerCase()
								  )
								? 400
								: 300,
						reference: resBuy?.data?.ident,
						message: message
							? message?.[0]
							: message || resBuy?.data?.Status || "success",
						msg: message
							? message?.[0]
							: message || resBuy?.data?.Status || "success",
					};
					console.log(
						{
							data: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
							volume,
						},
						nameType
					);
					if (resBuy?.data?.Status?.toLowerCase() === "failed") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({
							// 	user: req?.user?._id,
							// });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							transactionType: findPlanId?.category?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: dataRes?.reference ? dataRes?.reference : item_id,
							statusText: dataRes?.message ? dataRes?.message : "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: dataRes?.code,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = resBuy?.data?.api_response;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									param: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}

					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					// let resErr = error?.response?.data,
					// 	code = ["pending", "processing"]?.includes(resErr?.data?.Status?.toLowerCase())
					// 			? 200
					// 			: // resErr?.data?.Status?.toLowerCase() === "pending" ? 400
					// 			  300;

					let resErr = error?.response?.data,
						code = ["pending", "processing"]?.includes(
							resErr?.data?.Status?.toLowerCase()
						)
							? 400
							: 300;
					let message = resErr?.api_response?.split(". ");
					let er = resErr?.error ? resErr?.error?.[0] : "";
					if (Array.isArray(resErr)) {
					} else if (typeof resErr === "object") {
						let obj = Object.keys(resErr),
							firstErr = resErr?.[obj?.[0]];
						if (firstErr)
							if (Array.isArray(firstErr)) {
								er = firstErr?.[0];
							} else if (typeof firstErr === "object") {
							}
					}
					dataRes = {
						code: ["pending", "processing"]?.includes(
							resErr?.data?.Status?.toLowerCase()
						)
							? 400
							: 300,
						reference: resErr?.data?.ident,
						message: er
							? er
							: Array?.isArray(message)
							? message?.[0] || message?.toString()
							: resErr?.api_response || resErr?.data?.Status || "failed",
						msg: er
							? er
							: Array?.isArray(message)
							? message?.[0] || message?.toString()
							: resErr?.api_response || resErr?.data?.Status || "failed",
					};

					if (code === 300) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						let message = resErr?.api_response?.split(". ");
						dataRes = {
							code:
								resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
							reference: resErr?.data?.ident,
							message: er
								? er
								: Array?.isArray(message)
								? message?.[0] || message?.toString()
								: resErr?.api_response || resErr?.data?.Status || "failed",
							msg: er
								? er
								: Array?.isArray(message)
								? message?.[0] || message?.toString()
								: resErr?.api_response || resErr?.data?.Status || "failed",
						};

						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							transactionType: findPlanId?.category?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: dataRes?.reference || item_id,
							statusText: dataRes?.message || "failed",
							code: dataRes?.code || 300,
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "data", nameType);
						let thisEr = dataRes?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										thisEr === "Server Error" || thisEr?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${thisEr}`
														: ""
											  }`
											: thisEr,
								},
							],
						});
					} else {
						dataRes = dataRes;
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (nameType === "frankeyconnect") {
				try {
					let dd = {
						"phone": phone?.toString()?.split(" ")?.join(""),
						"request-id": item_id,
						"bypass": false,
					};
					// dd.data_plan = 7;
					dd.data_plan = findPlanId?.providerPlanId;
					dd.network = findPlanId?.providerNetworkId;

					resBuy = await axios.post(`https://frankeyconnect.com/api/data`, dd, {
						headers: {
							Authorization: `Token ${frankeyconnectToken}`,
						},
					});
					dataRes = {
						code:
							resBuy?.data?.status === "success"
								? 200
								: resBuy?.data?.status === "fail" || !resBuy?.data?.status
								? 300
								: 400,
						reference: resBuy?.data?.reference_no || item_id,
						msg: resBuy?.data?.message || resBuy?.data?.response,
					};
					console.log({ data: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "fail" || !resBuy?.data?.status) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({
							// 	user: req?.user?._id,
							// });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference:
								resBuy?.data?.reference_no || resBuy?.data?.transId || item_id,
							statusText: resBuy?.data?.message || "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: dataRes?.code ? dataRes?.code : 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	newTransactionFailed,
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = resBuy?.data?.message?.toString();
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.status === "fail") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							code: resErr?.status === "fail" ? 300 : 400,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
							},
							transactionType: findPlanId?.category?.categoryId,
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: resErr?.reference_no || resErr?.transId || item_id,
							statusText: resErr?.message
								? resErr?.message?.toString()
								: "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.message
							? resErr?.message?.toString()
							: error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: resErr?.status === "fail" ? 300 : 400,
							msg: resErr?.message,
							reference: resErr?.reference_no || resErr?.transId || item_id,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (["pearstelecom", "legitdataway"]?.includes(nameType)) {
				try {
					let dd = {
						"phone": phone?.toString()?.split(" ")?.join(""),
						"request-id": item_id,
						"bypass": false,
					};
					// dd.data_plan = 7;
					dd.data_plan = findPlanId?.providerPlanId;
					dd.network = findPlanId?.providerNetworkId;

					resBuy = await axios.post(
						nameType === "pearstelecom"
							? `https://pearstelecoms.com/api/data`
							: `https://legitdataway.com/api/data`,
						dd,
						{
							headers: {
								Authorization: `Token ${legitdatawayToken?.AccessToken}`,
							},
						}
					);
					dataRes = {
						code:
							resBuy?.data?.status === "success"
								? 200
								: resBuy?.data?.status === "fail" || !resBuy?.data?.status
								? 300
								: 400,
						reference: resBuy?.data?.transid || item_id,
						msg: resBuy?.data?.message || resBuy?.data?.response,
					};
					console.log({ data: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "fail" || !resBuy?.data?.status) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({
							// 	user: req?.user?._id,
							// });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference:
								resBuy?.data?.reference_no || resBuy?.data?.transId || item_id,
							statusText: resBuy?.data?.message || "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: dataRes?.code ? dataRes?.code : 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	newTransactionFailed,
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = resBuy?.data?.message?.toString();
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.status === "fail") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							code: resErr?.status === "fail" ? 300 : 400,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
							},
							transactionType: findPlanId?.category?.categoryId,
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: resErr?.reference_no || resErr?.transId || item_id,
							statusText: resErr?.message
								? resErr?.message?.toString()
								: "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.message
							? resErr?.message?.toString()
							: error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: resErr?.status === "fail" ? 300 : 400,
							msg: resErr?.message,
							reference: resErr?.reference_no || resErr?.transId || item_id,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (["salompay", "wapay", "edivatelecomm"]?.includes(nameType)) {
				try {
					let dd = {
						phone: phone?.toString()?.split(" ")?.join(""),
						ref: item_id,
						ported_number: true,
					};
					// dd.data_plan = 7;
					dd.data_plan = findPlanId?.providerPlanId;
					dd.network = findPlanId?.providerNetworkId;

					resBuy = await axios.post(
						nameType === "wapay"
							? "https://wapay.com.ng/api/data/"
							: nameType === "edivatelecomm"
							? "https://edivatelecomm.com.ng/api/data/"
							: `https://get.salompay.com/api/v1/data/`,
						dd,
						{
							headers: {
								Authorization: `Token ${tokenBiller?.apiKey}`,
							},
						}
					);
					dataRes = {
						code:
							resBuy?.data?.status === "success"
								? 200
								: resBuy?.data?.status === "fail" || !resBuy?.data?.status
								? 300
								: 400,
						reference: resBuy?.data?.transref || item_id,
						msg:
							resBuy?.data?.message ||
							resBuy?.data?.api_response ||
							resBuy?.data?.response ||
							resBuy?.data?.msg,
					};
					console.log({ data: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "fail" || !resBuy?.data?.status) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({
							// 	user: req?.user?._id,
							// });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference:
								resBuy?.data?.reference_no || resBuy?.data?.transId || item_id,
							statusText:
								dataRes?.msg ||
								resBuy?.data?.msg ||
								resBuy?.data?.message ||
								"failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: dataRes?.code ? dataRes?.code : 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	newTransactionFailed,
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = dataRes?.msg || resBuy?.data?.message?.toString();
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.status === "fail") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							code: resErr?.status === "fail" ? 300 : 400,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
							},
							transactionType: findPlanId?.category?.categoryId,
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: resErr?.reference_no || resErr?.transref || item_id,
							statusText: resErr?.msg || resErr?.message || "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.message || resErr?.msg || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: resErr?.status === "fail" ? 300 : 400,
							msg: resErr?.msg || resErr?.message,
							reference: resErr?.reference_no || resErr?.transId || item_id,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (nameType === "sirpdata") {
				try {
					let dd = {
						phone: phone?.toString()?.split(" ")?.join(""),
						ref: item_id,
					};
					dd.planId = findPlanId?.providerPlanId;
					dd.networkId = findPlanId?.providerNetworkId;

					resBuy = await axios.post(`https://sirpdata.com/api/data`, dd, {
						headers: {
							Authentication: `Token ${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.SIRPDATA_KEY
							}`,
						},
					});
					dataRes = {
						code: resBuy?.data?.code?.toString()?.startsWith("2")
							? 200
							: resBuy?.data?.code?.toString()?.startsWith("4")
							? 300
							: 400,
						reference: resBuy?.data?.description?.ourRef || item_id,
						msg:
							resBuy?.data?.description?.trueResponse ||
							resBuy?.data?.description?.narration,
					};
					console.log({ data: resBuy?.data }, nameType);

					if (dataRes?.code === 300) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({
							// 	user: req?.user?._id,
							// });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: dataRes?.reference || item_id,
							statusText:
								resBuy?.data?.description?.errorResponse ||
								dataRes?.msg ||
								"failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: dataRes?.code ? dataRes?.code : 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	newTransactionFailed,
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = newTransactionFailed?.statusText;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.success?.includes("false")) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							code: resErr?.code?.toString()?.startsWith("4") ? 300 : 400,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
							},
							transactionType: findPlanId?.category?.categoryId,
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: resErr?.description?.ourRef || item_id,
							statusText:
								resErr?.description?.errorResponse ||
								resErr?.description?.narration ||
								"failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resErr }, "data", nameType);
						let er = newTransactionFailed?.statusText || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: resErr?.code?.toString()?.startsWith("4") ? 300 : 400,
							msg:
								resErr?.description?.errorResponse ||
								resErr?.description?.narration,
							reference: resErr?.description?.ourRef || item_id,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (nameType === "easyaccess") {
				try {
					let dd = {
						mobileno: phone?.toString()?.split(" ")?.join(""),
						client_reference: item_id,
					};
					dd.dataplan = findPlanId?.providerPlanId;
					dd.network = findPlanId?.providerNetworkId;

					resBuy = await axios.post(
						`https://easyaccess.com.ng/api/data.php`,
						dd,
						{
							headers: {
								AuthorizationToken: tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.EASYACCESS_KEY,
							},
						}
					);
					dataRes = {
						code:
							resBuy?.data?.success === "true"
								? 200
								: resBuy?.data?.success?.includes("false")
								? 300
								: 400,
						reference: resBuy?.data?.reference_no
							? resBuy?.data?.reference_no
							: item_id,
						msg: resBuy?.data?.message,
					};
					console.log({ data: resBuy?.data }, nameType);

					if (resBuy?.data?.success?.includes("false")) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({
							// 	user: req?.user?._id,
							// });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference:
								resBuy?.data?.reference_no || resBuy?.data?.transId || item_id,
							statusText: resBuy?.data?.message || "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: dataRes?.code ? dataRes?.code : 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	newTransactionFailed,
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = resBuy?.data?.message?.toString();
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.success?.includes("false")) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							code: resErr?.success?.includes("false") ? 300 : 400,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
							},
							transactionType: findPlanId?.category?.categoryId,
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: resErr?.reference_no || resErr?.transId || item_id,
							statusText: resErr?.message
								? resErr?.message?.toString()
								: "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.message
							? resErr?.message?.toString()
							: error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: resErr?.success?.includes("false") ? 300 : 400,
							msg: resErr?.message,
							reference: resErr?.reference_no || resErr?.transId || item_id,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (nameType === "ringo") {
				try {
					let dd = {
						msisdn: phone?.toString()?.split(" ")?.join(""),
						serviceCode: "ADA",
						request_id: item_id,
					};
					if (findPlanId?.ringoGLPAY === "true") {
						dd.serviceCode = "GLPAY";
						dd.planId = findPlanId?.providerPlanId;
						dd.type = "GLO";
					} else {
						dd.product_id = findPlanId?.providerPlanId;
					}
					resBuy = await axios.post(
						`https://www.api.ringo.ng/api/agent/p2`,
						dd,
						{
							headers: {
								email: `${
									tokenBiller?.email
										? tokenBiller?.email
										: process.env.RINGO_EMAIL
								}`,
								password: `${
									tokenBiller?.password
										? tokenBiller?.password
										: process.env.RINGO_PASSWORD
								}`,
							},
						}
					);
					dataRes = {
						code:
							resBuy?.data?.status === "200"
								? 200
								: resBuy?.data?.status === "300"
								? 300
								: 400,
						reference:
							resBuy?.data?.TransRef || resBuy?.data?.transId || item_id,
						msg: resBuy?.data?.response || resBuy?.data?.message,
					};
					console.log({ data: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "300") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({
							// 	user: req?.user?._id,
							// });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference:
								resBuy?.data?.TransRef || resBuy?.data?.transId || item_id,
							statusText: resBuy?.data?.response
								? resBuy?.data?.response?.toString()
								: resBuy?.data?.message
								? resBuy?.data?.message?.toString()
								: "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: dataRes?.code ? dataRes?.code : 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	newTransactionFailed,
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = resBuy?.data?.message?.toString();
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				} catch (error) {
					let resErr = error?.response?.data;
					if (
						!resErr?.code &&
						resErr?.message?.toLowerCase() === "server error"
					) {
						dataRes = {
							code: 400,
							msg: resErr?.message,
							reference: resErr?.TransRef || resErr?.transId || item_id,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					} else if (resErr?.code?.toString() !== "400") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							code: resErr?.code ? resErr?.code : 300,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
							},
							transactionType: findPlanId?.category?.categoryId,
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: resErr?.TransRef || resErr?.transId || item_id,
							statusText: resErr?.message
								? resErr?.message?.toString()
								: "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.message
							? resErr?.message?.toString()
							: error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: resErr?.status,
							msg: resErr?.message,
							reference: resErr?.TransRef || resErr?.transId || item_id,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (nameType === "vtpass") {
				try {
					resBuy = await axios.post(
						process.env?.MY_ENV === "production"
							? `https://${
									["spectranet", "smile-direct"]?.includes(
										network?.toLowerCase()
									)
										? "api-service."
										: ""
							  }vtpass.com/api/pay`
							: `https://sandbox.vtpass.com/api/pay`,
						{
							phone: phone?.toString()?.split(" ")?.join(""),
							billersCode: phone?.toString()?.split(" ")?.join(""),
							serviceID: `${
								network?.toLowerCase() === "9mobile"
									? "etisalat"
									: network?.toLowerCase()
							}${
								["spectranet", "smile"]?.includes(network?.toLowerCase())
									? ["smile"]?.includes(network?.toLowerCase())
										? "-direct"
										: ""
									: "-data"
							}`,
							request_id: item_id?.slice(item_id?.lastIndexOf("|") + 1),
							variation_code: findPlanId?.providerPlanId,
						},
						{
							headers: {
								"api-key": `${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.VTPASS_KEY
								}`,
								"secret-key": `${
									tokenBiller?.apiKey
										? tokenBiller?.secondApiKey
										: process.env.VTPASS_SECRET_KEY
								}`,
							},
						}
					);
					dataRes = {
						code:
							resBuy?.data?.content?.transactions?.status === "delivered"
								? 200
								: resBuy?.data?.content?.transactions?.status === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.content?.transactions?.transactionId
							? resBuy?.data?.content?.transactions?.transactionId
							: item_id,
						msg: resBuy?.data?.response_description,
					};
					console.log({ data: resBuy?.data }, nameType);

					if (
						!["delivered", "pending"]?.includes(
							resBuy?.data?.content?.transactions?.status
						)
					) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							transactionType: findPlanId?.category?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: dataRes?.reference,
							statusText: dataRes?.msg ? dataRes?.msg : "failed",
							description: `${network} Data purchase of NGN ${factorPrice} for ${phone
								?.toString()
								?.split(" ")
								?.join("")}`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = dataRes?.msg;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				} catch (error) {
					if (walletType === "CG_WALLET" && req?.userDomain === "live") {
						findCgWallet = await CgBalanceModel.findOne({
							user: req?.user?._id,
							category: findPlanId?.category?._id,
							// network: findPlanId?.network?._id,
						});
						let update1 = {
							$inc: {
								volume: Number(volume),
							},
						};
						await CgBalanceModel.findByIdAndUpdate(findCgWallet?._id, update1, {
							new: true,
						});
					} else {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
					}
					let resErr = error.response?.data;
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "data",
						transactionType: findPlanId?.category?.categoryId,
						deviceProperties: req?.deviceInfo,
						properties: {
							phone: phone?.toString()?.split(" ")?.join(""),
							network: findPlanId?.category?.categoryId?.includes("_")
								? findPlanId?.category?.categoryId?.slice(
										0,
										findPlanId?.category?.categoryId?.indexOf("_")
								  )
								: findPlanId?.category?.categoryId,
							planId: findPlanId?.providerPlanId,
							amount: factorPrice,
							resData: resBuy?.data,
							dataRes,
						},
						amount: factorPrice,
						domain: req?.userDomain,
						channel: req?.userAuth,
						prevBalance:
							req?.userDomain === "test"
								? wallet?.test_available
								: wallet?.available,
						balance:
							req?.userDomain === "test"
								? wallet?.test_available
								: wallet?.available,
						status: false,
						reference: resErr?.reference ? resErr?.reference : item_id,
						statusText: resErr?.message ? resErr?.message : "failed",
						description: `${network} Data purchase of NGN ${factorPrice} for ${phone
							?.split(" ")
							?.join("")}`,
						code: resErr?.code ? resErr?.code : 300,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					console.log({ errorAPI: resErr }, "data", nameType);
					let er = resErr?.message ? resErr?.message : error?.message;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code ? resErr?.code : 300,
						reference: item_id,
						error: [
							{
								param: `data-${nameType}`,
								msg:
									er === "Server Error" || er?.includes("getaddrinfo")
										? `Service currently unavailable, try again later.${
												req?.user?.isAdmin
													? ` ${nameType?.toUpperCase()} returned ${er}`
													: ""
										  }`
										: er,
							},
						],
					});
				}
			}

			if (nameType === "smeplug") {
				try {
					resBuy = await axios.post(
						`https://smeplug.ng/api/v1/data/purchase`,
						{
							phone: phone?.toString()?.split(" ")?.join(""),
							network_id: findPlanId?.providerNetworkId,
							plan_id: findPlanId?.providerPlanId,
							customer_reference: item_id,
						},
						{
							headers: {
								Authorization: `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.SMEPLUG_KEY
								}`,
							},
						}
					);
					dataRes = {
						code:
							resBuy?.data?.data?.current_status === "success"
								? 200
								: resBuy?.data?.data?.current_status === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.data?.reference,
						msg: resBuy?.data?.data?.msg,
					};
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.data?.current_status?.toLowerCase() !== "pending") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code: resErr?.data?.current_status === "pending" ? 400 : 300,
									reference: item_id,
									msg: resErr?.msg,
								},
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: item_id,
							statusText: resErr?.msg ? resErr?.msg : "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: resErr?.data?.current_status === "pending" ? 400 : 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.msg ? resErr?.msg : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: resErr?.data?.current_status === "pending" ? 400 : 300,
							reference: item_id,
							msg: resErr?.msg,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (nameType === "starnuel") {
				try {
					resBuy = await axios.post(
						`https://smeplug.ng/api/v1/data/purchase`,
						{
							phone: phone?.toString()?.split(" ")?.join(""),
							network: findPlanId?.providerNetworkId,
							data_plan: findPlanId?.providerPlanId,
							ref: item_id,
							ported_number: false,
						},
						{
							headers: {
								Authorization: `Token ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.STARNUEL_KEY
								}`,
							},
						}
					);
					dataRes = {
						code:
							resBuy?.data?.data?.current_status === "success"
								? 200
								: resBuy?.data?.data?.current_status === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.data?.reference,
						msg: resBuy?.data?.data?.msg,
					};
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.data?.current_status?.toLowerCase() !== "pending") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code: resErr?.data?.current_status === "pending" ? 400 : 300,
									reference: item_id,
									msg: resErr?.msg,
								},
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: item_id,
							statusText: resErr?.msg ? resErr?.msg : "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: resErr?.data?.current_status === "pending" ? 400 : 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.msg ? resErr?.msg : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: resErr?.data?.current_status === "pending" ? 400 : 300,
							reference: item_id,
							msg: resErr?.msg,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (nameType === "odisco") {
				try {
					resBuy = await axios.post(
						`https://odisco.com.ng/api/airtime/?apikey=${
							tokenBiller?.apiKey ? tokenBiller?.apiKey : process.env.ODISCO_KEY
						}&network_code=${findPlanId?.providerNetworkId}&phone=${phone
							?.split(" ")
							?.join("")}&product_code=${findPlanId?.providerPlanId}`
					);
					dataRes = {
						code:
							resBuy?.data?.status?.toString() === "success"
								? 200
								: resBuy?.data?.status?.toString() === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.reference || item_id,
						msg: resBuy?.data?.Api_Response || resBuy?.data?.message,
					};
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.data?.status?.toString() !== "pending") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code:
										resErr?.data?.status?.toString() === "pending" ? 400 : 300,
									reference: item_id,
									msg: resErr?.Api_Response || resErr?.message,
								},
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: item_id,
							statusText: resErr?.Api_Response || resErr?.message || "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.toString()?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: resErr?.data?.status?.toString() === "pending" ? 400 : 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.Api_Response || resErr?.message || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: resErr?.data?.status?.toString() === "pending" ? 400 : 300,
							reference: item_id,
							msg: resErr?.Api_Response || resErr?.message,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (nameType === "uzobest") {
				try {
					// console.log({ tokenBiller, body: req?.body, findPlanId });
					resBuy = await axios.post(
						`https://uzobestgsm.ng/api/v1/purchase_data`,
						{
							phone_number: phone?.split(" ")?.join(""),
							network_id: Number(findPlanId?.providerNetworkId),
							plan_id: Number(findPlanId?.providerPlanId),
							customer_reference: item_id,
							ported: true,
						},
						{
							headers: {
								Authorization: tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.UZOBEST_KEY,
							},
						}
					);
					let message = resBuy?.data?.response || resBuy?.data?.message;
					dataRes = {
						code:
							resBuy?.data?.status?.toLowerCase() === "successful"
								? 200
								: ["pending", "processing"]?.includes(
										resBuy?.data?.status?.toLowerCase()
								  )
								? 200
								: // : ["pending", "processing"]?.includes(
								  //   		resBuy?.data?.status?.toLowerCase()
								  //     )
								  //   ? 400
								  300,
						reference: resBuy?.data?.transaction_id,
						message: message?.split(". ")?.[0] || message?.toString(),
						msg: message?.split(". ")?.[0] || message?.toString(),
					};
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error.response?.data;
					if (
						!["pending", "processing"]?.includes(resErr?.status?.toLowerCase())
					) {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								volume: Number(findCgWallet?.volume) + Number(volume),
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code: resErr?.status?.toLowerCase() === "pending" ? 400 : 300,
									reference: resErr?.transaction_id
										? resErr?.transaction_id
										: item_id,
									msg: resErr?.response || resErr?.message,
								},
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: resErr?.transaction_id
								? resErr?.transaction_id
								: item_id,
							statusText: resErr?.response || resErr?.message || "failed",
							description: `${
								findPlanId?.network
							} Data Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.split(" ")?.join("")} | ${
								findPlanId?.validity
							} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
							code: ["pending", "processing"]?.includes(
								resErr?.status?.toLowerCase()
							)
								? 400
								: 300,
							volume,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resErr }, "data", nameType);
						let er = resErr?.response || resErr?.message || error?.message;

						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: ["pending", "processing"]?.includes(
								resErr?.status?.toLowerCase()
							)
								? 400
								: 300,
							reference: item_id,
							error: [
								{
									path: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					} else {
						dataRes = {
							code: ["pending", "processing"]?.includes(
								resErr?.status?.toLowerCase()
							)
								? 200
								: 300,
							// code: ["pending", "processing"]?.includes(
							// 	resErr?.status?.toLowerCase()
							// )
							// 	? 400
							// 	: 300,
							reference: resErr?.transaction_id
								? resErr?.transaction_id
								: item_id,
							msg: resErr?.response || resErr?.message,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"data side"
						);
					}
				}
			}

			if (
				[
					"teetop",
					"honourworld",
					"moavoxpay",
					"kemtech",
					"vickybest",
					"mercyfound",
				]?.includes(nameType)
			) {
				try {
					let resOne = await axios.post(
						`/data/buy`,
						{
							phone: phone?.toString()?.split(" ")?.join(""),
							network: findPlanId?.providerNetworkId,
							planId: Number(findPlanId?.providerPlanId),
						},
						{
							headers: {
								Authorization:
									nameType === "teetop"
										? `Bearer ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.TEETOP_API_KEY
										  }`
										: nameType === "vickybest"
										? `Bearer ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.VICKYBEST_API_KEY
										  }`
										: nameType === "honourworld"
										? `Bearer ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.HONOURWORLD_API_KEY
										  }`
										: nameType === "kemtech"
										? `Bearer ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.KEMTECH_API_KEY
										  }`
										: nameType === "moavoxpay"
										? `Bearer ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.MOAVOXPAY_API_KEY
										  }`
										: nameType === "mercyfound"
										? `Bearer ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.MERCYFOUND_API_KEY
										  }`
										: "",
							},
							baseURL:
								nameType === "teetop"
									? envAlt?.teetopApiEndpoint || process.env.TEETOP_API_ENDPOINT
									: nameType === "vickybest"
									? envAlt?.vickybestApiEndpoint ||
									  process.env.VICKYBEST_API_ENDPOINT
									: nameType === "honourworld"
									? // ? process.env.HONOURWORLD_API_ENDPOINT2 ||
									  //   process.env.HONOURWORLD_API_ENDPOINT
									  envAlt?.honourworldApiEndpoint ||
									  "https://api.honourworld.com/api/v2"
									: nameType === "kemtech"
									? envAlt?.kemtechApiEndpoint ||
									  process.env.KEMTECH_API_ENDPOINT
									: nameType === "moavoxpay"
									? envAlt?.moavoxpayApiEndpoint ||
									  process.env.MOAVOXPAY_API_ENDPOINT
									: nameType === "mercyfound"
									? envAlt?.mercyfoundApiEndpoint ||
									  process.env.MERCYFOUND_API_ENDPOINT
									: "",
						}
					);

					resBuy = resOne?.data;
					console.log(
						{
							data: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
							volume,
						},
						nameType
					);
					dataRes = {
						code:
							resBuy?.data?.code?.toString() === "200"
								? 200
								: resBuy?.data?.code?.toString() === "300"
								? 300
								: 400,
						reference: resBuy?.data?.reference
							? resBuy?.data?.reference
							: item_id,
						msg: resBuy?.data?.message || resBuy?.data?.msg,
						message: resBuy?.data?.message || resBuy?.data?.msg,
					};

					if (resBuy?.data?.code?.toString() === "300") {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							status: false,
							reference: resBuy?.data?.reference || item_id,
							statusText:
								resBuy?.data?.message || resBuy?.data?.msg || "failed",
							description: `${
								findPlanId?.network
							} Data purchase of NGN ${factorPrice} for ${phone
								?.split(" ")
								?.join("")} | ${findPlanId?.validity} | ${
								findPlanId?.allowance
							}`,
							code: dataRes?.code || 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});

						newTransactionFailed?.save();
						console.log({ errorAPI: resBuy?.data }, "data");
						let er = resBuy?.data?.message || resBuy?.data?.msg;
						console.log({ er });
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resBuy?.data?.code,
							reference: item_id,
							error: [
								{
									param: nameType,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				} catch (error) {
					let resErr = error.response?.data;
					if (
						typeof resErr === "string" &&
						resErr?.startsWith("<!DOCTYPE html>")
					) {
						tempResBuy = { code: 400, data: resErr };
					} else {
						if (walletType === "CG_WALLET" && req?.userDomain === "live") {
							findCgWallet = await CgBalanceModel.findOne({
								user: req?.user?._id,
								category: findPlanId?.category?._id,
								// network: findPlanId?.network?._id,
							});
							let update1 = {
								$inc: {
									volume: Number(volume),
								},
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
						} else {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
						}
						let resErr = error.response?.data;
						var newTransactionFailed = new TransactionModel({
							transactionType: findPlanId?.category?.categoryId,
							provider: nameType,
							item_id,
							user: req?.user?._id,
							deviceProperties: req?.deviceInfo,
							type: "data",
							properties: {
								phone: phone?.toString()?.split(" ")?.join(""),
								network: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
								planId: findPlanId?.providerPlanId,
								amount: factorPrice,
								resData: resErr,
							},
							status: false,
							code: resErr?.code || 300,
							reference: resErr?.reference || getUniquePasscode(10),
							statusText: resErr?.error?.[0]?.msg
								? Array.isArray(resErr?.error?.[0]?.msg)
									? resErr?.error?.[0]?.msg?.[0]
									: resErr?.error?.[0]?.msg?.toString()
								: "failed",
							description: `${
								findPlanId?.network
							} Data purchase of NGN ${factorPrice} for ${phone
								?.split(" ")
								?.join("")} | ${findPlanId?.validity} | ${
								findPlanId?.allowance
							}`,
							amount: factorPrice,
							domain: req?.userDomain,
							channel: req?.userAuth,
							prevBalance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							balance:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr, message: error?.message }, "data");
						let er =
							resErr?.error?.[0]?.msg || resErr?.message || error?.message;
						console.log({ er });
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.code,
							reference: item_id,
							error: [
								{
									param: `data-${nameType}`,
									msg:
										er === "Server Error" || er?.includes("getaddrinfo")
											? `Service currently unavailable, try again later.${
													req?.user?.isAdmin
														? ` ${nameType?.toUpperCase()} returned ${er}`
														: ""
											  }`
											: er,
								},
							],
						});
					}
				}
			}
		}

		if (req?.userDomain === "live")
			if ((!resBuy || !dataRes?.code || dataRes?.code === 300) && !tempResBuy) {
				if (walletType === "CG_WALLET" && req?.userDomain === "live") {
					findCgWallet = await CgBalanceModel.findOne({
						user: req?.user?._id,
						category: findPlanId?.category?._id,
						// network: findPlanId?.network?._id,
					});
					let update1 = {
						$inc: {
							volume: Number(volume),
						},
					};
					await CgBalanceModel.findByIdAndUpdate(findCgWallet?._id, update1, {
						new: true,
					});
				} else {
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

					let update1 =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
				}
				var newTransactionFailed = new TransactionModel({
					transactionType: findPlanId?.category?.categoryId,
					provider: nameType,
					item_id,
					user: req?.user?._id,
					deviceProperties: req?.deviceInfo,
					type: "data",
					properties: {
						phone: phone?.toString()?.split(" ")?.join(""),
						network: findPlanId?.category?.categoryId?.includes("_")
							? findPlanId?.category?.categoryId?.slice(
									0,
									findPlanId?.category?.categoryId?.indexOf("_")
							  )
							: findPlanId?.category?.categoryId,
						planId: findPlanId?.providerPlanId,
						amount: factorPrice,
						resData: resBuy?.data || null,
						dataRes: dataRes || null,
					},
					status: false,
					code: 300,
					reference: item_id,
					statusText: "failed",
					description: `${
						findPlanId?.network
					} Data Purchase of NGN ${numberWithCommas(
						Number(factorPrice).toFixed(2)
					)} for ${phone?.toString()?.split(" ")?.join("")} | ${
						findPlanId?.validity
					} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
					amount: factorPrice,
					domain: req?.userDomain,
					channel: req?.userAuth,
					prevBalance:
						req?.userDomain === "test"
							? wallet?.test_available
							: wallet?.available,
					balance:
						req?.userDomain === "test"
							? wallet?.test_available
							: wallet?.available,
					volume,
					apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
					callbackUrl:
						callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
				});
				newTransactionFailed?.save();
				return ErrorResponse(
					res,
					400,
					"Transaction could not be completed, please try again later",
					`data-${nameType}`
				);
			}

		var debitWallet =
				req?.userDomain === "test" ? wallet?.test_available : wallet?.available,
			actualAmount = factorPrice,
			resCode = dataRes?.code || resBuy?.data?.data?.code || tempResBuy?.code;

		if (nameType === "ringo") {
			actualAmount = resBuy?.data?.amountCharged;
		}
		if (nameType === "sirpdata") {
			actualAmount = resBuy?.data?.amountCharged;
		}
		if (nameType === "easyaccess") {
			actualAmount = resBuy?.data?.amountcharged;
		}
		if (nameType === "rpi") {
			actualAmount = resBuy?.data?.paid_amount;
		}
		if (nameType === "vtpass") {
			actualAmount = resBuy?.data?.content?.transactions?.total_amount;
		}
		if (nameType === "chosen") {
			actualAmount = resBuy?.data?.plan_amount;
		}

		var newTransaction = new TransactionModel({
			item_id,
			user: req?.user?._id,
			provider: nameType,
			type: "data",
			deviceProperties: req?.deviceInfo,
			properties: {
				phone: phone?.toString()?.split(" ")?.join(""),
				network: findPlanId?.category?.categoryId?.includes("_")
					? findPlanId?.category?.categoryId?.slice(
							0,
							findPlanId?.category?.categoryId?.indexOf("_")
					  )
					: findPlanId?.category?.categoryId,
				planId: findPlanId?.providerPlanId,
				amount: factorPrice,
				resData: resBuy?.data || tempResBuy?.data,
				dataRes,
				purchased_code:
					resBuy?.data?.purchased_code ||
					resBuy?.data?.pins ||
					resBuy?.data?.data_pin ||
					null,
				data_pin:
					resBuy?.data?.Pin ||
					resBuy?.data?.cards ||
					resBuy?.data?.tokens ||
					resBuy?.data?.data_pin ||
					resBuy?.data?.pins ||
					resBuy?.data?.purchased_code ||
					null,
			},
			amount: factorPrice,
			actualAmount,
			reference: dataRes?.reference || item_id,
			statusText: dataRes?.message
				? dataRes?.message?.toString()
				: dataRes?.msg
				? dataRes?.msg?.toString()
				: "success",
			description: `${findPlanId?.network} Data purchase ${
				walletType === "CG_WALLET" && req?.userDomain === "live"
					? ``
					: `of NGN ${numberWithCommas(Number(factorPrice).toFixed(2))}`
			} for ${phone?.toString()?.split(" ")?.join("")} | ${
				findPlanId?.validity
			} | ${findPlanId?.allowance}${findPlanId?.size || ""}`,
			domain: req?.userDomain,
			channel: req?.userAuth,
			walletType,
			amount:
				walletType === "CG_WALLET" && req?.userDomain === "live"
					? 0
					: factorPrice,
			prevBalance:
				walletType === "CG_WALLET" && req?.userDomain === "live"
					? Number(findCgWallet?.volume)
					: Number(debitWallet),
			balance:
				walletType === "CG_WALLET" && req?.userDomain === "live"
					? Number(findCgWallet?.volume) - volume
					: Number(debitWallet) - Number(factorPrice),
			transactionType: findPlanId?.category?.categoryId,
			profit:
				walletType === "CG_WALLET" && req?.userDomain === "live"
					? 0
					: Number(factorPrice) - Number(findPlanId?.provider_price),
			volume,
			apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
			callbackUrl: callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
			// code: dataRes?.code || 200,
			code: [200, 400]?.includes(resCode)
				? resCode
				: resCode === 104
				? 400
				: resCode || 200,
		});
		newTransaction?.save();

		if (walletType === "CG_WALLET" && req?.userDomain === "live") {
			try {
				var wallet_item_id = await getSerialNo(res, CgHistoryModel, "CG|W", {
					user: req?.user?._id,
					title: "wallet",
					createdAt: {
						$gte: date,
					},
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var newHistory = new CgHistoryModel({
				transaction: newTransaction?._id,
				user: req?.user?._id,
				prevBalance: findCgWallet?.volume,
				balance: findCgWallet?.volume - Number(volume),
				amount: volume,
				description: `${findPlanId?.network} ${findPlanId?.allowance}${
					findPlanId?.size || ""
				} CG Data purchase`,
				item_id: wallet_item_id,
				domain: req?.userDomain,
				channel: req?.userAuth,
				deviceProperties: req?.deviceInfo,
				usage: "data",
			});

			await newHistory?.save();
		} else {
			try {
				var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
					user: req?.user?._id,
					title: "wallet",
					createdAt: {
						$gte: date,
					},
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var newHistory = new WalletHistory({
				transaction: newTransaction?._id,
				user: req?.user?._id,
				prevBalance: debitWallet,
				balance: debitWallet - Number(factorPrice),
				amount: factorPrice,
				description: `${findPlanId?.network} ${findPlanId?.allowance} ${
					findPlanId?.size || ""
				} Data purchase`,
				item_id: wallet_item_id,
				domain: req?.userDomain,
				channel: req?.userAuth,
				deviceProperties: req?.deviceInfo,
				usage: "data",
			});

			await newHistory?.save();
		}

		await referralSystem(req, res, usecase, factorPrice, newTransaction?.type);
		await PendingTransactionModel.deleteMany({ user: req?.user?._id });
		currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
		res.json({
			msg: `${findPlanId?.network} Data purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for ${phone?.toString()?.split(" ")?.join("")} | ${
				findPlanId?.validity
			} | ${findPlanId?.allowance}${findPlanId?.size || ""} ${
				newTransaction?.code?.toString() === "200"
					? "was successful"
					: "pending"
			}`,
			data:
				req?.userAuth === "api"
					? {
							...dataRes,
							reference: item_id,
							description: newTransaction?.description,
							message: newTransaction?.statusText,
							type: newTransaction?.type,
							data_pin:
								newTransaction?.properties?.data_pin ||
								newTransaction?.properties?.purchased_code,
					  }
					: { ...newTransaction?._doc, user: req?.user },
		});
	} catch (error) {
		if (newHistory) {
			if (walletType === "CG_WALLET" && req?.userDomain === "live") {
				findCgWallet = await CgBalanceModel.findOne({
					user: req?.user?._id,
					category: findPlanId?.category?._id,
					// network: findPlanId?.network?._id,
				});
				let update1 = {
					$inc: {
						volume: Number(volume),
					},
				};
				await CgBalanceModel.findByIdAndUpdate(findCgWallet?._id, update1, {
					new: true,
				});
			} else {
				await WalletHistory.findByIdAndDelete(newHistory?._id);
				let update =
					req?.userDomain === "test"
						? { $inc: { test_available: Number(factorPrice) } }
						: { $inc: { available: Number(factorPrice) } };
				await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);
			}
		}
		if (newTransaction)
			await TransactionModel.findByIdAndDelete(newTransaction?._id);
		console.log(error.message);
		let message = error?.message || "An unexpected error occurred";

		if (error.code === "ECONNREFUSED") {
			message = "A service is currently unavailable. Please try again later.";
		} else if (error.message?.includes("ECONNREFUSED")) {
			message = "A service connection failed. Please try again later.";
		}

		return res.status(500).json({
			error: [{ msg: `Server Error: ${message}`, param: "server" }],
		});
	}
};

export const validateSmileEmail = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { phone, network } = req?.body;

		let nameType = "vtpass",
			resBuy;

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});

		if (nameType === "vtpass") {
			try {
				let serviceID = `smile-driect`;

				let url =
					process.env?.MY_ENV === "production"
						? `https://api-service.vtpass.com/api/merchant-verify/smile/email`
						: `https://sandbox.vtpass.com/api/merchant-verify/smile/email`;

				resBuy = await axios.post(
					url,
					{
						serviceID,
						billersCode: phone,
					},
					{
						headers: {
							"api-key": `${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.VTPASS_KEY || process.env.TEMP_VTPASS_KEY
							}`,
							"secret-key": `${
								tokenBiller?.apiKey
									? tokenBiller?.secondApiKey
									: process.env.VTPASS_SECRET_KEY ||
									  process.env.TEMP_VTPASS_SECRET_KEY
							}`,
						},
					}
				);
				console.log({ smile_direct: resBuy?.data }, nameType);
				if (resBuy?.data?.content?.error) {
					console.log({ errorAPI: resBuy?.data }, "smile_direct", nameType);
					let er = resBuy?.data?.content?.error;
					return ErrorResponse(res, 400, null, null, null, {
						error: [
							{
								param: `smile_direct-${nameType}`,
								msg:
									er === "Server Error" || er?.includes("getaddrinfo")
										? `Service currently unavailable, try again later.${
												req?.user?.isAdmin
													? ` ${nameType?.toUpperCase()} returned ${er}`
													: ""
										  }`
										: er,
							},
						],
					});
				}
			} catch (error) {
				let resErr = error.response?.data;
				console.log({ errorAPI: resErr }, "smile_direct", nameType);
				let er = resErr?.message ? resErr?.message : error?.message;
				return ErrorResponse(res, 400, null, null, null, {
					code: resErr?.code ? resErr?.code : 300,
					error: [
						{
							param: `smile_direct-${nameType}`,
							msg:
								er === "Server Error" || er?.includes("getaddrinfo")
									? `Service currently unavailable, try again later.${
											req?.user?.isAdmin
												? ` ${nameType?.toUpperCase()} returned ${er}`
												: ""
									  }`
									: er,
						},
					],
				});
			}
		}

		res.json({ msg: `${network} validation successful`, data: resBuy?.data });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const toggleAllDataPlan = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { enabler } = req?.query;
		let errArr = [];

		if (enabler) {
			let enableArr = ["enable", "disable"];
			if (!enableArr?.includes(enabler))
				errArr.push({
					msg: "Invalid enabler option, kindly double check",
					param: "enabler",
					suggestions: enableArr,
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await DataBundleModel.updateMany({}, { enabler }, { new: true });

		let data = await DataBundleModel.find()
			.populate(`category ${req?.user?.isAdmin ? "biller" : ""}`, "name")
			.sort("network biller -price");

		res.json({
			msg: `All data plans ${enabler}d successfully`,
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const addDataBundlePriceForAnotherBiller = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let {
			price,
			resellerPrice,
			standalonePrice,
			topuserPrice,
			networkId,
			planId,
			biller,
			dataplan,
			provider_price,
			apiPrice,
			ringoGLPAY,
		} = req?.body;

		let errArr = [];

		let checkIdBiller = isValidObjectId(biller);
		if (!checkIdBiller)
			errArr.push({
				msg: "Invalid biller id",
				param: "biller",
			});
		if (checkIdBiller) {
			var findBiller = await BillerModel.findById(biller);

			if (!findBiller)
				errArr.push({
					msg: "Invalid biller id",
					param: "biller",
				});
		}

		let checkIdPlan = isValidObjectId(dataplan);
		if (!checkIdPlan)
			errArr.push({
				msg: "Invalid dataplan id",
				param: "dataplan",
			});
		if (checkIdPlan) {
			var findPlan = await DataBundleModel.findById(dataplan);

			if (!findPlan)
				errArr.push({
					msg: "Invalid dataplan id",
					param: "dataplan",
				});

			if (findPlan) {
				let dataBiller = await findPlan?.billerList?.find(
					item => item?.biller?.toString() === biller
				);
				if (dataBiller)
					errArr.push({
						msg: "Biller exist for this data plan, please update its value if need be",
						param: "biller",
					});
			}
		}

		if (Number(price) <= 0)
			errArr.push({
				msg: "Invalid price, kindly double check",
				param: "price",
			});
		if (Number(provider_price) <= 0)
			errArr.push({
				msg: "Invalid provider_price, kindly double check",
				param: "provider_price",
			});
		if (apiPrice)
			if (Number(apiPrice) <= 0)
				errArr.push({
					msg: "Invalid api' price, kindly double check",
					param: "apiPrice",
				});
		if (resellerPrice)
			if (Number(resellerPrice) <= 0)
				errArr.push({
					msg: "Invalid resellers' price, kindly double check",
					param: "resellerPrice",
				});
		if (standalonePrice)
			if (Number(standalonePrice) <= 0)
				errArr.push({
					msg: "Invalid standalones' price, kindly double check",
					param: "standalonePrice",
				});
		if (topuserPrice)
			if (Number(topuserPrice) <= 0)
				errArr.push({
					msg: "Invalid topuser' price, kindly double check",
					param: "price",
				});

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let nameType = "";
		if (findBiller?.billerId?.toLowerCase()?.includes("ringo")) {
			nameType = "ringo";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("smeplug")) {
			nameType = "smeplug";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("chosen")) {
			nameType = "chosen";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("rpi")) {
			nameType = "rpi";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("ogdams")) {
			nameType = "ogdams";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("uzobest")) {
			nameType = "uzobest";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("vtpass")) {
			nameType = "vtpass";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("honourworld")) {
			nameType = "honourworld";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("husmo")) {
			nameType = "husmo";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("datastation")) {
			nameType = "datastation";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("kvdata")) {
			nameType = "kvdata";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("gladtidingsdata")) {
			nameType = "gladtidingsdata";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("geodnatechsub")) {
			nameType = "geodnatechsub";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("uzobestgsm")) {
			nameType = "uzobestgsm";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("rossytechs")) {
			nameType = "rossytechs";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("datamesolution")) {
			nameType = "datamesolution";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("odisco")) {
			nameType = "odisco";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("starnuel")) {
			nameType = "starnuel";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("maskawasub")) {
			nameType = "maskawasub";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("teetop")) {
			nameType = "teetop";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("vickybest")) {
			nameType = "vickybest";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("moavoxpay")) {
			nameType = "moavoxpay";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("kemtech")) {
			nameType = "kemtech";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("clubkonnect")) {
			nameType = "clubkonnect";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("easyaccess")) {
			nameType = "easyaccess";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("frankeyconnect")) {
			nameType = "frankeyconnect";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("legitdataway")) {
			nameType = "legitdataway";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("salompay")) {
			nameType = "salompay";
		}
		if (findBiller?.billerId?.toLowerCase()?.includes("wapay")) {
			nameType = "wapay";
		}
		if (
			[
				"bello-ventures",
				"pearstelecom",
				"sirpdata",
				"fordlink",
				"mercyfound",
				"edivatelecomm",
			]?.includes(findBiller?.billerId?.toLowerCase())
		) {
			nameType = findBiller?.billerId?.toLowerCase();
		}

		if (!nameType)
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Service is not available at the moment, kindly check back later",
					param: "biller",
					details: "No biller available for this service",
				},
			]);

		let findCategory = await CategoryModel.findById(findPlan?.category);

		if (
			![
				"datamesolution",
				"odisco",
				"starnuel",
				"easyaccess",
				"frankeyconnect",
				"legitdataway",
				"salompay",
				"wapay",
				"pearstelecom",
				"edivatelecomm",
			]?.includes(findBiller?.billerId)
		)
			try {
				var resp = await axios.get(
						`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
							req?.headers.host
						}/api/v1/biller/${nameType}`,
						{
							headers: {
								"Authorization": req.header("Authorization"),
								"InApp": req?.header("Authorization"),
								"frontend-source": req?.header("frontend-source"),
							},
						}
					),
					data = resp?.data?.data?.data
						? resp?.data?.data?.data
						: resp?.data?.data
						? resp?.data?.data
						: resp?.data;
				let mainFind = [
					"chosen",
					"rpi",
					"husmo",
					"datastation",
					"datamesolution",
					"clubkonnect",
					"maskawasub",
					"rossytechs",
					"kvdata",
					"gladtidingsdata",
					"uzobestgsm",
					"geodnatechsub",
					"bello-ventures",
					"fordlink",
				]?.includes(nameType)
					? data?.all
					: data;
				var findData = mainFind?.find(
					item =>
						item?.networkId?.toString() === networkId?.toString() &&
						planId?.toString() === item?.planId?.toString()
				);
				if (!findData)
					errArr?.push({
						msg: "Data plan not found for the requested biller",
						param: "biller",
					});
			} catch (error) {
				console.log({ error });
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}
		else {
			let typer = findCategory?.categoryId?.includes("_")
				? findCategory?.categoryId?.slice(
						0,
						findCategory?.categoryId?.indexOf("_")
				  )
				: findCategory?.categoryId;
			var findData = {
				planId: planId || getUniquePasscode(3),
				networkId: networkId || typer,
				network: typer,
			};
		}

		let checkDP = await DataPriceModel.findOne({
			biller,
			providerNetworkId: networkId,
			providerPlanId: planId,
			category: findPlan?.category,
		});
		if (checkDP)
			errArr?.push({
				msg: "Data plan exist for the requested biller",
				param: "planId",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);
		let preSaveData = {};
		if (
			findBiller?.billerId === "ringo" &&
			findData?.ringoGLPAY === "true" &&
			ringoGLPAY === "true"
		) {
			preSaveData.ringoGLPAY = "true";
		} else {
			preSaveData.ringoGLPAY = "false";
		}

		let newDataPrice = new DataPriceModel({
			providerPlanId: findData?.planId,
			providerNetworkId: findData?.networkId,
			price,
			resellerPrice,
			standalonePrice,
			topuserPrice,
			biller,
			dataplan,
			provider_price,
			apiPrice,
			category: findPlan?.category,
			ringoGLPAY: preSaveData?.ringoGLPAY,
		});

		await newDataPrice?.save();

		let categoryBiller = [...findCategory?.billerList, biller];

		let saveData = {
			$push: {
				billerList: {
					biller,
					price: newDataPrice?._id,
				},
			},
			available:
				biller === findCategory?.biller?.toString()
					? true
					: findPlan?.available,
		};

		await CategoryModel?.findByIdAndUpdate(
			findPlan?.category,
			{
				billerList: [...new Set(categoryBiller.map(item => item.toString()))],
			},
			{ new: true }
		);

		await DataBundleModel?.findByIdAndUpdate(
			dataplan,
			biller === findCategory?.biller?.toString()
				? {
						...saveData,
						biller,
						price,
						topuserPrice,
						resellerPrice,
						standalonePrice,
						providerPlanId: findData?.planId,
						providerNetworkId: findData?.networkId,
						provider_price,
						apiPrice,
				  }
				: saveData,
			{ new: true }
		);

		let sendIt = await DataBundleModel.findById(dataplan)
			.populate("category biller", "name categoryId billerId")
			.populate({
				path: "billerList",
				populate: {
					path: "price",
				},
			})
			.populate({
				path: "billerList",
				populate: {
					path: "biller",
					select: "name",
				},
			});

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `created data price ${findPlan?.allowance}${
				findPlan?.size || ""
			} | ${findPlan?.validity} ${findCategory?.name} by ${findBiller?.name}`,
			domain: req?.userDomain,
			reference: newDataPrice?._id,
			IdPath: "DataPrice",
			data: newDataPrice,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Data price ${findPlan?.allowance}${findPlan?.size || ""} | ${
				findPlan?.validity
			} ${findCategory?.name} by ${findBiller?.name} created successfully`,
			data: sendIt,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const removeDataBundlePriceForABiller = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { biller, dataplan } = req?.query;

		let errArr = [];

		let checkIdBiller = isValidObjectId(biller);
		if (!checkIdBiller)
			errArr.push({
				msg: "Invalid biller id",
				param: "biller",
			});
		if (checkIdBiller) {
			var findBiller = await BillerModel.findById(biller);

			if (!findBiller)
				errArr.push({
					msg: "Invalid biller id",
					param: "biller",
				});
		}

		let checkIdPlan = isValidObjectId(dataplan);
		if (!checkIdPlan)
			errArr.push({
				msg: "Invalid dataplan id",
				param: "dataplan",
			});
		if (checkIdPlan) {
			var findPlan = await DataBundleModel.findById(dataplan);

			if (!findPlan)
				errArr.push({
					msg: "Invalid dataplan id",
					param: "dataplan",
				});

			if (findPlan) {
				let dataBiller = await findPlan?.billerList?.find(
					item => item?.biller?.toString() === biller
				);
				if (!dataBiller)
					errArr.push({
						msg: "Biller does not exist for this data plan",
						param: "biller",
					});
			}
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let nameType = findBiller?.billerId?.toLowerCase();

		if (!nameType)
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Service is not available at the moment, kindly check back later",
					param: "biller",
					details: "No biller available for this service",
				},
			]);

		let findCategory = await CategoryModel.findById(findPlan?.category);

		let checkDP = await DataPriceModel.findOne({
			biller,
			category: findPlan?.category,
			dataplan,
		});
		if (!checkDP)
			errArr?.push({
				msg: "Data plan does not exist for the requested biller",
				param: "planId",
			});

		if (biller === findPlan?.biller?.toString())
			errArr?.push({
				msg: "Please switch current active biller to proceed",
				param: "biller",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let saveData = {
			billerList: findPlan?.billerList?.filter(
				it => it?.biller?.toString() !== biller
			),
		};

		await CategoryModel?.findByIdAndUpdate(findPlan?.category, {
			$pull: { billerList: biller },
		});

		await DataBundleModel?.findByIdAndUpdate(dataplan, saveData);

		let sendIt = await DataBundleModel.findById(dataplan)
			.populate("category biller", "name categoryId billerId")
			.populate({
				path: "billerList",
				populate: {
					path: "price",
				},
			})
			.populate({
				path: "billerList",
				populate: {
					path: "biller",
					select: "name",
				},
			});

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `deleted data price ${findPlan?.allowance}${
				findPlan?.size || ""
			} | ${findPlan?.validity} ${findCategory?.name} by ${findBiller?.name}`,
			domain: req?.userDomain,
			reference: checkDP?._id,
			IdPath: "DataPrice",
			data: checkDP,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Data price ${findPlan?.allowance}${findPlan?.size || ""} | ${
				findPlan?.validity
			} ${findCategory?.name} by ${findBiller?.name} removed successfully`,
			data: sendIt,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const scheduledUpdateProviderPrice = async () => {
	try {
		let networkArr = ["airtel", "glo", "mtn", "9mobile"],
			returnedDataVtpass = [],
			returnedDataHonour = [],
			returnedDataMoavox = [],
			returnedDataVickybest = [],
			returnedDataTeetop = [],
			returnedDataRingo = [];
		let tokenRingo = await BillerModel.findOne({
			billerId: { $regex: "ringo", $options: "i" },
		});

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		if (tokenRingo) {
			for (let n = 0; n < networkArr.length; n++) {
				try {
					var resp = await axios.post(
						"https://www.api.ringo.ng/api/agent/p2",
						{
							serviceCode: "DTA",
							network: networkArr?.[n],
						},
						{
							headers: {
								email: `${
									tokenRingo?.email
										? tokenRingo?.email
										: process.env.RINGO_EMAIL
								}`,
								password: `${
									tokenRingo?.password
										? tokenRingo?.password
										: process.env.RINGO_PASSWORD
								}`,
							},
						}
					);
					var data = resp?.data?.data ? resp?.data?.data : resp?.data,
						newData = [];
					for (let s = 0; s < data?.length; s++) {
						newData?.push({
							...data?.[s],
							networkId: data?.[s]?.network,
							planId: data?.[s]?.product_id,
							network: networkArr?.[n]?.toUpperCase(),
						});
					}
					returnedDataRingo = [...returnedDataRingo, ...newData];
				} catch (error) {
					console.log(error.message);
				}
			}
		}

		let tokenBillerVtpass = await BillerModel.findOne({
			billerId: { $regex: "vtpass", $options: "i" },
		});

		networkArr = [
			"airtel",
			"glo",
			"mtn",
			"9mobile",
			"spectranet",
			"smile-direct",
		];

		for (let n = 0; n < networkArr.length; n++) {
			try {
				let url =
					process.env?.MY_ENV === "production"
						? `https://${
								["spectranet", "smile-direct"]?.includes(networkArr?.[n])
									? "api-service."
									: ""
						  }vtpass.com/api/service-variations?serviceID=${
								networkArr?.[n] === "9mobile" ? "etisalat" : networkArr?.[n]
						  }${
								["spectranet", "smile-direct"]?.includes(networkArr?.[n])
									? ""
									: "-data"
						  }`
						: `https://sandbox.vtpass.com/api/service-variations?serviceID=${
								networkArr?.[n] === "9mobile" ? "etisalat" : networkArr?.[n]
						  }${
								["spectranet", "smile-direct"]?.includes(networkArr?.[n])
									? ""
									: "-data"
						  }`;
				var respVtpass = await axios.get(url, {
					headers: {
						"api-key": `${
							tokenBillerVtpass?.apiKey
								? tokenBillerVtpass?.apiKey
								: process.env.VTPASS_KEY
						}`,
						"public-key": `${
							tokenBillerVtpass?.thirdApiKey
								? tokenBillerVtpass?.thirdApiKey
								: process.env.VTPASS_PUBLIC_KEY
						}`,
					},
				});
				var data = respVtpass?.data?.content?.varations
						? respVtpass?.data?.content?.varations
						: respVtpass?.data,
					newData = [];

				for (let s = 0; s < data?.length; s++) {
					newData?.push({
						...data?.[s],
						networkId: networkArr?.[n],
						planId: data?.[s]?.variation_code,
						network: networkArr?.[n]?.toUpperCase(),
					});
				}
				returnedDataVtpass = [...returnedDataVtpass, ...newData];
			} catch (error) {
				console.log(error.message);
			}
		}
		let agentAccountName =
			envAlt?.agentAccountName || process.env.AGENT_ACCOUNT_NAME;

		if (
			![
				"Vickybest Telecom",
				"V12 Pay",
				"Fantastic Fisayo",
				"Mel Data Services",
				"SPRINT DATA",
				"Vee's Telecom",
				"Bliz",
				"Allbrite Digitals",
				"Noney Data Plug",
				"Rosezee Telecom",
				"Durable Telecommunications",
				"MySub",
				"M.O Data Plug",
				// "ALLAHU LATEEF INTEGRATED SERVICES LIMITED",
				"Giwa Digital",
				"QuickTopUp Telecom",
				"OG DATA",
				"OG NETWORK",
				"DONATEL TELECOM",
				"Ediva Telecoms",
				"GEEK VTU",
				"Marachdata",
			]?.includes(agentAccountName)
		)
			try {
				let tokenBillerHonour = await BillerModel.findOne({
					billerId: { $regex: "honourworld", $options: "i" },
				});
				var resData = await axios.get(`/data`, {
					headers: {
						Authorization: `Bearer ${
							tokenBillerHonour?.apiKey
								? tokenBillerHonour?.apiKey
								: process.env.HONOURWORLD_API_KEY
						}`,
					},
					baseURL:
						// ? process.env.HONOURWORLD_API_ENDPOINT2 ||
						//   process.env.HONOURWORLD_API_ENDPOINT
						envAlt?.honourworldApiEndpoint ||
						"https://api.honourworld.com/api/v2",
				});
				returnedDataHonour = [
					...resData?.data?.data?.map(item => {
						return { ...item, networkId: item?.name };
					}),
				];
			} catch (error) {
				let er = error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message;
				console.log({
					errorAPI: error.response?.data,
					message: error?.message,
					er,
				});
			}

		if (
			[
				"Vickybest Telecom",
				"Moavox Pay",
				"Fantastic Fisayo",
				"Yema Telecom",
				"Mel Data Services",
				"Sprint Data",
				"Bliz",
				"Allbrite Digitals",
				"Noney Data Plug",
				"Rosezee Telecom",
				"Durable Telecommunications",
				"MySub",
				"M.O Data Plug",
				"ALLAHU LATEEF INTEGRATED SERVICES LIMITED",
				"Giwa Digital",
				"OG DATA",
				"OG NETWORK",
				"DONATEL TELECOM",
				"Ediva Telecoms",
				"GEEK VTU",
				"Marachdata",
			]?.includes(agentAccountName)
		)
			try {
				let tokenBillerTeetop = await BillerModel.findOne({
					billerId: { $regex: "teetop", $options: "i" },
				});
				var resData = await axios.get(`/data`, {
					headers: {
						Authorization: `Bearer ${
							tokenBillerTeetop?.apiKey
								? tokenBillerTeetop?.apiKey
								: process.env.TEETOP_API_KEY
						}`,
					},
					baseURL:
						envAlt?.teetopApiEndpoint || process?.env?.TEETOP_API_ENDPOINT,
				});
				returnedDataTeetop = [
					...resData?.data?.data?.map(item => {
						return { ...item, networkId: item?.name };
					}),
				];
			} catch (error) {
				let er = error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message;
				console.log({
					errorAPI: error.response?.data,
					message: error?.message,
					er,
				});
			}
		if (
			[
				"Vee's Telecom",
				"QuickTopUp Telecom",
				"V12 Pay",
				"My Mobile VTU",
			]?.includes(agentAccountName)
		)
			try {
				let tokenBillerVickybest = await BillerModel.findOne({
					billerId: { $regex: "vickybest", $options: "i" },
				});
				var resData = await axios.get(`/data`, {
					headers: {
						Authorization: `Bearer ${
							tokenBillerVickybest?.apiKey
								? tokenBillerVickybest?.apiKey
								: process.env.VICKYBEST_API_KEY
						}`,
					},
					baseURL:
						envAlt?.vickybestApiEndpoint ||
						process?.env?.VICKYBEST_API_ENDPOINT,
				});
				returnedDataVickybest = [
					...resData?.data?.data?.map(item => {
						return { ...item, networkId: item?.name };
					}),
				];
			} catch (error) {
				let er = error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message;
				console.log({
					errorAPI: error.response?.data,
					message: error?.message,
					er,
				});
			}

		if (
			[
				"Kemtech Enterprises",
				"V12 Pay",
				"Fantastic Fisayo",
				"Noney Data Plug",
				"Vickybest Telecom",
				"Mel Data Services",
				"Yema Telecommunications",
				"Rosezee Telecom",
				"Giwa Digital",
				"OG DATA",
				"Vee's Telecom",
				"OG NETWORK",
				"DONATEL TELECOM",
				"Bliz",
			]?.includes(agentAccountName)
		)
			try {
				let tokenBillerTeetop = await BillerModel.findOne({
					billerId: { $regex: "moavoxpay", $options: "i" },
				});
				var resData = await axios.get(`/data`, {
					headers: {
						Authorization: `Bearer ${
							tokenBillerTeetop?.apiKey
								? tokenBillerTeetop?.apiKey
								: process.env.MOAVOXPAY_API_KEY
						}`,
					},
					baseURL:
						envAlt?.moavoxpayApiEndpoint ||
						process?.env?.MOAVOXPAY_API_ENDPOINT,
				});
				returnedDataMoavox = [
					...resData?.data?.data?.map(item => {
						return { ...item, networkId: item?.name };
					}),
				];
			} catch (error) {
				let er = error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message;
				console.log({
					errorAPI: error.response?.data,
					message: error?.message,
					er,
				});
			}

		let tokenBillerHusmo = await BillerModel.findOne({
			billerId: { $regex: "husmo", $options: "i" },
		});
		if (["Kemtech Enterprises", "Teetop Digitals"]?.includes(agentAccountName))
			try {
				var resp = await axios.get("https://husmodataapi.com/api/user", {
						headers: {
							Authorization: `Token ${
								tokenBillerHusmo?.apiKey
									? tokenBillerHusmo?.apiKey
									: process.env.HUSMODATA_KEY
							}`,
						},
					}),
					data = resp?.data?.data ? resp?.data?.data : resp?.data,
					returnedDataHusmo = {},
					dataPLan = data?.Dataplans;

				// Data Sorting
				if (dataPLan?.MTN_PLAN) {
					returnedDataHusmo = {
						...returnedDataHusmo,
						mtn: [
							...dataPLan?.MTN_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.GLO_PLAN) {
					returnedDataHusmo = {
						...returnedDataHusmo,
						glo: [
							...dataPLan?.GLO_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.AIRTEL_PLAN) {
					returnedDataHusmo = {
						...returnedDataHusmo,
						airtel: [
							...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.["9MOBILE_PLAN"]) {
					returnedDataHusmo = {
						...returnedDataHusmo,
						"9mobile": [
							...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}

				returnedDataHusmo = [
					...returnedDataHusmo?.mtn,
					...returnedDataHusmo?.glo,
					...returnedDataHusmo?.airtel,
					...returnedDataHusmo?.["9mobile"],
				];
			} catch (error) {
				console.log(error.message);
			}

		let tokenBillerDataStation = await BillerModel.findOne({
			billerId: { $regex: "datastation", $options: "i" },
		});
		try {
			var resp = await axios.get(
					`${
						envAlt?.datastationUrl ||
						process.env.DATASTATION_URL ||
						"https://datastation.com.ng"
					}/api/user`,
					{
						headers: {
							Authorization: `Token ${
								tokenBillerDataStation?.apiKey
									? tokenBillerDataStation?.apiKey
									: process.env.DATASTATION_KEY
							}`,
						},
					}
				),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedDataStation = {},
				dataPLan = data?.Dataplans;

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedDataStation = {
					...returnedDataStation,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedDataStation = {
					...returnedDataStation,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedDataStation = {
					...returnedDataStation,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedDataStation = {
					...returnedDataStation,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}

			returnedDataStation = [
				...returnedDataStation?.mtn,
				...returnedDataStation?.glo,
				...returnedDataStation?.airtel,
				...returnedDataStation?.["9mobile"],
			];
		} catch (error) {
			console.log(error.message);
		}

		let tokenBillerKvdata = await BillerModel.findOne({
			billerId: { $regex: "kvdata", $options: "i" },
		});
		try {
			var resp = await axios.get(`https://kvdata.net/api/user`, {
					headers: {
						Authorization: `Token ${
							tokenBillerKvdata?.apiKey
								? tokenBillerKvdata?.apiKey
								: process.env.KVDATA_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedKvdata = {},
				dataPLan = data?.Dataplans;

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedKvdata = {
					...returnedKvdata,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedKvdata = {
					...returnedKvdata,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedKvdata = {
					...returnedKvdata,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedKvdata = {
					...returnedKvdata,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}

			returnedKvdata = [
				...returnedKvdata?.mtn,
				...returnedKvdata?.glo,
				...returnedKvdata?.airtel,
				...returnedKvdata?.["9mobile"],
			];
		} catch (error) {
			console.log(error.message);
		}
		let tokenBillerGladtidingsdata = await BillerModel.findOne({
			billerId: { $regex: "gladtidingsdata", $options: "i" },
		});
		try {
			var resp = await axios.get(`https://gladtidingsdata.com/api/user`, {
					headers: {
						Authorization: `Token ${
							tokenBillerGladtidingsdata?.apiKey
								? tokenBillerGladtidingsdata?.apiKey
								: process.env.GLADTIDINGSDATA_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedGladtidingsdata = {},
				dataPLan = data?.Dataplans;

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedGladtidingsdata = {
					...returnedGladtidingsdata,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedGladtidingsdata = {
					...returnedGladtidingsdata,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedGladtidingsdata = {
					...returnedGladtidingsdata,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedGladtidingsdata = {
					...returnedGladtidingsdata,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}

			returnedGladtidingsdata = [
				...returnedGladtidingsdata?.mtn,
				...returnedGladtidingsdata?.glo,
				...returnedGladtidingsdata?.airtel,
				...returnedGladtidingsdata?.["9mobile"],
			];
		} catch (error) {
			console.log(error.message);
		}
		let tokenBillerGeodnatechsub = await BillerModel.findOne({
			billerId: { $regex: "geodnatechsub", $options: "i" },
		});
		try {
			var resp = await axios.get(`https://geodnatechsub.com/api/user`, {
					headers: {
						Authorization: `Token ${
							tokenBillerGeodnatechsub?.apiKey
								? tokenBillerGeodnatechsub?.apiKey
								: process.env.GEODNATECHSUB_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedGeodnatechsub = {},
				dataPLan = data?.Dataplans;

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedGeodnatechsub = {
					...returnedGeodnatechsub,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedGeodnatechsub = {
					...returnedGeodnatechsub,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedGeodnatechsub = {
					...returnedGeodnatechsub,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedGeodnatechsub = {
					...returnedGeodnatechsub,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}

			returnedGeodnatechsub = [
				...returnedGeodnatechsub?.mtn,
				...returnedGeodnatechsub?.glo,
				...returnedGeodnatechsub?.airtel,
				...returnedGeodnatechsub?.["9mobile"],
			];
		} catch (error) {
			console.log(error.message);
		}
		let tokenBillerbelloVentures = await BillerModel.findOne({
			billerId: { $regex: "bello-ventures", $options: "i" },
		});
		try {
			var resp = await axios.get(`https://bello-ventures.com/api/user`, {
					headers: {
						Authorization: `Token ${
							tokenBillerbelloVentures?.apiKey
								? tokenBillerbelloVentures?.apiKey
								: process.env.BELLO_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedbelloVentures = {},
				dataPLan = data?.Dataplans;

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedbelloVentures = {
					...returnedbelloVentures,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedbelloVentures = {
					...returnedbelloVentures,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedbelloVentures = {
					...returnedbelloVentures,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedbelloVentures = {
					...returnedbelloVentures,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}

			returnedbelloVentures = [
				...returnedbelloVentures?.mtn,
				...returnedbelloVentures?.glo,
				...returnedbelloVentures?.airtel,
				...returnedbelloVentures?.["9mobile"],
			];
		} catch (error) {
			console.log(error.message);
		}
		let tokenBillerFordlink = await BillerModel.findOne({
			billerId: { $regex: "fordlink", $options: "i" },
		});
		try {
			var resp = await axios.get(`https://fordlink.net/api/user`, {
					headers: {
						Authorization: `Token ${
							tokenBillerFordlink?.apiKey
								? tokenBillerFordlink?.apiKey
								: process.env.FORDLINK_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedFordlink = {},
				dataPLan = data?.Dataplans;

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedFordlink = {
					...returnedFordlink,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedFordlink = {
					...returnedFordlink,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedFordlink = {
					...returnedFordlink,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedFordlink = {
					...returnedFordlink,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}

			returnedFordlink = [
				...returnedFordlink?.mtn,
				...returnedFordlink?.glo,
				...returnedFordlink?.airtel,
				...returnedFordlink?.["9mobile"],
			];
		} catch (error) {
			console.log(error.message);
		}
		let tokenBillerUzobestgsm = await BillerModel.findOne({
			billerId: { $regex: "uzobestgsm", $options: "i" },
		});
		try {
			var resp = await axios.get(`https://uzobestgsm.com/api/user`, {
					headers: {
						Authorization: `Token ${
							tokenBillerUzobestgsm?.apiKey
								? tokenBillerUzobestgsm?.apiKey
								: process.env.UZOBESTGSM_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedUzobestgsm = {},
				dataPLan = data?.Dataplans;

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedUzobestgsm = {
					...returnedUzobestgsm,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedUzobestgsm = {
					...returnedUzobestgsm,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedUzobestgsm = {
					...returnedUzobestgsm,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedUzobestgsm = {
					...returnedUzobestgsm,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}

			returnedUzobestgsm = [
				...returnedUzobestgsm?.mtn,
				...returnedUzobestgsm?.glo,
				...returnedUzobestgsm?.airtel,
				...returnedUzobestgsm?.["9mobile"],
			];
		} catch (error) {
			console.log(error.message);
		}
		let tokenBillerRossyTechs = await BillerModel.findOne({
			billerId: { $regex: "rossytechs", $options: "i" },
		});
		try {
			var resp = await axios.get(`https://rossytechs.com/api/user`, {
					headers: {
						Authorization: `Token ${
							tokenBillerRossyTechs?.apiKey
								? tokenBillerRossyTechs?.apiKey
								: process.env.ROSSYTECHS_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedDataRossyTechs = {},
				dataPLan = data?.Dataplans;

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedDataRossyTechs = {
					...returnedDataRossyTechs,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedDataRossyTechs = {
					...returnedDataRossyTechs,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedDataRossyTechs = {
					...returnedDataRossyTechs,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedDataRossyTechs = {
					...returnedDataRossyTechs,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}

			returnedDataRossyTechs = [
				...returnedDataRossyTechs?.mtn,
				...returnedDataRossyTechs?.glo,
				...returnedDataRossyTechs?.airtel,
				...returnedDataRossyTechs?.["9mobile"],
			];
		} catch (error) {
			console.log(error.message);
		}

		let tokenBillerDataMeSolution = await BillerModel.findOne({
			billerId: { $regex: "datamesolution", $options: "i" },
		});
		if (["Vickybest Telecom"]?.includes(agentAccountName))
			try {
				var resp = await axios.get("https://datamesolution.com/api/user", {
						headers: {
							Authorization: `Token ${
								tokenBillerDataMeSolution?.apiKey
									? tokenBillerDataMeSolution?.apiKey
									: process.env.DATAMESOLUTION_KEY
							}`,
						},
					}),
					data = resp?.data?.data ? resp?.data?.data : resp?.data,
					returnedDatameSolution = {},
					dataPLan = data?.Dataplans;

				// Data Sorting
				if (dataPLan?.MTN_PLAN) {
					returnedDatameSolution = {
						...returnedDatameSolution,
						mtn: [
							...dataPLan?.MTN_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.GLO_PLAN) {
					returnedDatameSolution = {
						...returnedDatameSolution,
						glo: [
							...dataPLan?.GLO_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.AIRTEL_PLAN) {
					returnedDatameSolution = {
						...returnedDatameSolution,
						airtel: [
							...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.["9MOBILE_PLAN"]) {
					returnedDatameSolution = {
						...returnedDatameSolution,
						"9mobile": [
							...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}

				returnedDatameSolution = [
					...returnedDatameSolution?.mtn,
					...returnedDatameSolution?.glo,
					...returnedDatameSolution?.airtel,
					...returnedDatameSolution?.["9mobile"],
				];
			} catch (error) {
				console.log(error.message);
			}

		let tokenBillerMaskawasub = await BillerModel.findOne({
			billerId: { $regex: "maskawasub", $options: "i" },
		});
		if (["Sprint Data", "SPRINT DATA"]?.includes(agentAccountName))
			try {
				var resp = await axios.get("https://maskawasub.com/api/user", {
						headers: {
							Authorization: `Token ${
								tokenBillerMaskawasub?.apiKey
									? tokenBillerMaskawasub?.apiKey
									: process.env.MASKAWASUB_KEY
							}`,
						},
					}),
					data = resp?.data?.data ? resp?.data?.data : resp?.data,
					returnedMaskawasub = {},
					dataPLan = data?.Dataplans;

				// Data Sorting
				if (dataPLan?.MTN_PLAN) {
					returnedMaskawasub = {
						...returnedMaskawasub,
						mtn: [
							...dataPLan?.MTN_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.GLO_PLAN) {
					returnedMaskawasub = {
						...returnedMaskawasub,
						glo: [
							...dataPLan?.GLO_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.AIRTEL_PLAN) {
					returnedMaskawasub = {
						...returnedMaskawasub,
						airtel: [
							...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.["9MOBILE_PLAN"]) {
					returnedMaskawasub = {
						...returnedMaskawasub,
						"9mobile": [
							...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}

				returnedMaskawasub = [
					...returnedMaskawasub?.mtn,
					...returnedMaskawasub?.glo,
					...returnedMaskawasub?.airtel,
					...returnedMaskawasub?.["9mobile"],
				];
			} catch (error) {
				console.log(error.message);
			}

		let tokenBillerUzo = await BillerModel.findOne({
			billerId: { $regex: "uzobest", $options: "i" },
		});
		try {
			var resp = await axios.get("https://uzobestgsm.ng/api/v1/dataplans", {
					headers: {
						Authorization: tokenBillerUzo?.apiKey
							? tokenBillerUzo?.apiKey
							: process.env.UZOBEST_KEY,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedDataUzo = [];

			data?.forEach(item =>
				returnedDataUzo?.push({
					...item,
					networkId:
						item?.network === "9MOBILE"
							? 3
							: item?.network === "GLO"
							? 4
							: item?.network === "AIRTEL"
							? 2
							: 1,
				})
			);
		} catch (error) {
			console.log(error.message);
		}

		let allDataPrices = await DataPriceModel.find().populate(
				"biller",
				"billerId"
			),
			newPrices = [];
		if (!["Vickybest Telecom"]?.includes(agentAccountName))
			for (let al = 0; al < allDataPrices.length; al++) {
				if (allDataPrices?.[al]?.biller?.billerId?.includes("vtpass")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataVtpass?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.variation_amount !==
							allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.variation_amount,
								platform: "vtpass",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.variation_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.variation_amount ||
									allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("uzobest")) {
					let dataPlan = await DataPlanModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataUzo?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.price?.toString() !==
							allDataPrices?.[al]?.provider_price?.toString()
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.price,
								platform: "uzobest",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataPlanModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.price || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.price || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("husmo")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataHusmo?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "husmo",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("maskawasub")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDatameSolution?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "maskawasub",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("datamesolution")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDatameSolution?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "datamesolution",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("datastation")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataStation?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "datastation",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("kvdata")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedKvdata?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "kvdata",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (
					allDataPrices?.[al]?.biller?.billerId?.includes("gladtidingsdata")
				) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedGladtidingsdata?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "gladtidingsdata",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				// if (
				// 	!["Vee's Telecom", "Fantastic Fisayo", "Rosezee Telecom"]?.includes(
				// 		agentAccountName
				// 	)
				// )
				// 	if (
				// 		allDataPrices?.[al]?.biller?.billerId?.includes("geodnatechsub")
				// 	) {
				// 		let dataPlan = await DataBundleModel.findById(
				// 			allDataPrices?.[al]?.dataplan
				// 		);
				// 		let findPlan2 = returnedGeodnatechsub?.find(
				// 			item =>
				// 				allDataPrices?.[al]?.providerNetworkId?.toString() ===
				// 					item?.networkId?.toString() &&
				// 				allDataPrices?.[al]?.providerPlanId?.toString() ===
				// 					item?.planId?.toString()
				// 		);

				// 		if (findPlan2) {
				// 			if (
				// 				findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
				// 			) {
				// 				newPrices?.push({
				// 					old: allDataPrices?.[al]?.provider_price,
				// 					new: findPlan2?.plan_amount,
				// 					platform: "geodnatechsub",
				// 				});
				// 				if (
				// 					allDataPrices?.[al]?.biller?._id?.toString() ===
				// 					dataPlan?.biller?.toString()
				// 				) {
				// 					await DataBundleModel.findByIdAndUpdate(
				// 						allDataPrices?.[al]?.dataplan,
				// 						{
				// 							provider_price:
				// 								findPlan2?.plan_amount || dataPlan?.provider_price,
				// 						}
				// 					);
				// 				}
				// 				await DataPriceModel.findByIdAndUpdate(
				// 					allDataPrices?.[al]?._id,
				// 					{
				// 						provider_price:
				// 							findPlan2?.plan_amount ||
				// 							allDataPrices?.[al]?.provider_price,
				// 					}
				// 				);
				// 			}
				// 		}
				// 	}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("bello-ventures")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedbelloVentures?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "bello-ventures",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("fordlink")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedFordlink?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "fordlink",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("uzobestgsm")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedUzobestgsm?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "uzobestgsm",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("rossytechs")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataRossyTechs?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (
							findPlan2?.plan_amount !== allDataPrices?.[al]?.provider_price
						) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.plan_amount,
								platform: "rossytechs",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.plan_amount || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.plan_amount || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}

				if (allDataPrices?.[al]?.biller?.billerId?.includes("moavoxpay")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataMoavox?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (findPlan2?.price !== allDataPrices?.[al]?.provider_price) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.price,
								platform: "moavoxpay",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.price || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.price || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("teetop")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataTeetop?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (findPlan2?.price !== allDataPrices?.[al]?.provider_price) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.price,
								platform: "teetop",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.price || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.price || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("ringo")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataRingo?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (findPlan2?.price !== allDataPrices?.[al]?.provider_price) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.price,
								platform: "ringo",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.price || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.price || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("vickybest")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataVickybest?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (findPlan2?.price !== allDataPrices?.[al]?.provider_price) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.price,
								platform: "vickybest",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.price || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.price || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
				if (allDataPrices?.[al]?.biller?.billerId?.includes("honourworld")) {
					let dataPlan = await DataBundleModel.findById(
						allDataPrices?.[al]?.dataplan
					);
					let findPlan2 = returnedDataHonour?.find(
						item =>
							allDataPrices?.[al]?.providerNetworkId?.toString() ===
								item?.networkId?.toString() &&
							allDataPrices?.[al]?.providerPlanId?.toString() ===
								item?.planId?.toString()
					);

					if (findPlan2) {
						if (findPlan2?.price !== allDataPrices?.[al]?.provider_price) {
							newPrices?.push({
								old: allDataPrices?.[al]?.provider_price,
								new: findPlan2?.price,
								platform: "honourworld",
							});
							if (
								allDataPrices?.[al]?.biller?._id?.toString() ===
								dataPlan?.biller?.toString()
							) {
								await DataBundleModel.findByIdAndUpdate(
									allDataPrices?.[al]?.dataplan,
									{
										provider_price:
											findPlan2?.price || dataPlan?.provider_price,
									}
								);
							}
							await DataPriceModel.findByIdAndUpdate(allDataPrices?.[al]?._id, {
								provider_price:
									findPlan2?.price || allDataPrices?.[al]?.provider_price,
							});
						}
					}
				}
			}
		console.log({
			new: newPrices,
			length: newPrices?.length,
			done: moment().format("DD/MM/YYYY hh:mm:ss A"),
		});
	} catch (error) {
		console.log({ err: error.message });
	}
};

export const updateVtpassCronJobs = async () => {
	try {
		let findTransaction = await TransactionModel.find({
			code: 400,
			provider: "vtpass",
		});

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "vtpass", $options: "i" },
		});

		for (let r = 0; r < findTransaction.length; r++) {
			try {
				let url =
					process.env?.MY_ENV === "production"
						? `https://api-service.vtpass.com/api/requery`
						: `https://sandbox.vtpass.com/api/requery`;
				var resp = await axios.post(
						url,
						{
							request_id: findTransaction?.[r]?.item_id?.slice(
								findTransaction?.[r]?.item_id?.lastIndexOf("|") + 1
							),
						},
						{
							headers: {
								"api-key": `${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.VTPASS_KEY
								}`,
								"public-key": `${
									tokenBiller?.thirdApiKey
										? tokenBiller?.thirdApiKey
										: process.env.VTPASS_PUBLIC_KEY
								}`,
							},
						}
					),
					data = resp?.data?.contents;

				console.log({ data });
				if (
					["failed", "reversal", "reversed"]?.includes(
						data?.transactions?.status
					)
				) {
					if (
						moment
							.duration(
								moment(findTransaction?.[r]?.createdAt).diff(
									moment("01-08-2024")
								)
							)
							.asDays() <= 0
					) {
						await TransactionModel.findByIdAndUpdate(
							findTransaction?.[r]?._id,
							{
								statusText: "failed",
								properties: {
									...findTransaction?.[r]?.properties,
									resData: {
										...findTransaction?.[r]?.properties?.resData,
										code: 300,
									},
								},
								code: 300,
							},
							{ new: true }
						);
					} else {
						let wallet = await WalletModel.findOne({
							user:
								findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
						});
						await TransactionModel.findByIdAndUpdate(
							findTransaction?.[r]?._id,
							{
								code: 300,
								properties: {
									...findTransaction?.[r]?.properties,
									resData: resp?.data,
								},
								statusText: resp?.data?.response_description,
								status: false,
							}
						);
						let today = moment(moment().subtract(2, "hours"));
						let date = today.toISOString();

						if (findTransaction?.[r]?.walletType === "MAIN_WALLET") {
							await WalletModel.findByIdAndUpdate(wallet?._id, {
								available: wallet?.available + findTransaction?.[r]?.amount,
							});
							try {
								var wallet_item_id = await getSerialNo(
									null,
									WalletHistory,
									"WH|W",
									{
										user:
											findTransaction?.[r]?.user?._id ||
											findTransaction?.[r]?.user,
										title: "wallet",
										createdAt: {
											$gte: date,
										},
									}
								);
							} catch (error) {
								console.log({ error: error.message });
							}

							let datum = {
								transaction: findTransaction?.[r]?._id,
								user:
									findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
								prevBalance: wallet?.available,
								balance:
									wallet?.available + Number(findTransaction?.[r]?.amount),
								amount: findTransaction?.[r]?.amount,
								item_id: wallet_item_id,
								domain: findTransaction?.[r]?.domain,
								channel: findTransaction?.[r]?.channel,
								deviceProperties: findTransaction?.[r]?.deviceProperties,
								usage: findTransaction?.[r]?.type,
								type: "credit",
							};

							if (findTransaction?.[r]?.type === "electricity")
								datum = {
									...datum,
									description: `${findTransaction?.[r]?.properties?.disco} Electricity Purchase Reversal`,
								};
							if (findTransaction?.[r]?.type === "airtime")
								datum = {
									...datum,
									description: `${findTransaction?.[r]?.properties?.network} Airtime Purchase Reversal`,
								};
							if (findTransaction?.[r]?.type === "data") {
								var findPlanId = await DataPlanModel.findOne({
									planId: findTransaction?.[r]?.properties?.planId?.toString(),
								}).populate("category biller");
								datum = {
									...datum,
									description: `${
										findPlanId?.network ||
										findTransaction?.[r]?.transactionType ||
										findTransaction?.[r]?.properties?.network ||
										""
									} ${findPlanId?.allowance || ""}${
										findPlanId?.size || ""
									} Data Purchase Reversal`,
								};
							}
							if (findTransaction?.[r]?.type === "education")
								datum = {
									...datum,
									description: `${findTransaction?.[r]?.properties?.type} Education Purchase Reversal`,
								};
							if (findTransaction?.[r]?.type === "cables")
								datum = {
									...datum,
									description: `${findTransaction?.[r]?.properties?.packagename} Cable Purchase Reversal`,
								};

							var newHistory = new WalletHistory({ ...datum });
							await newHistory?.save();
							console.log({ newHistory }, "main_wallet", {
								findTransaction: findTransaction?.[r],
							});
						} else if (findTransaction?.[r]?.walletType === "CG_WALLET") {
							if (findTransaction?.[r]?.type === "data") {
								var findPlanId = await DataPlanModel.findOne({
									planId: findTransaction?.[r]?.properties?.planId?.toString(),
								}).populate("category biller");
								var volume;

								if (findPlanId?.size === "GB") volume = findPlanId?.allowance;
								else if (findPlanId?.size === "MB")
									volume = findPlanId?.allowance / 1000;
								else if (findPlanId?.size === "TB")
									volume = findPlanId?.allowance * 1000;

								var findCgWallet = await CgBalanceModel.findOne({
									user:
										findTransaction?.[r]?.user?._id ||
										findTransaction?.[r]?.user,
									category: findPlanId?.category?._id,
								});
								let update1 = {
									volume: Number(findCgWallet?.volume) + Number(volume),
								};
								await CgBalanceModel.findByIdAndUpdate(
									findCgWallet?._id,
									update1,
									{
										new: true,
									}
								);
								try {
									var wallet_item_id = await getSerialNo(
										null,
										CgHistoryModel,
										"CG|W",
										{
											user:
												findTransaction?.[r]?.user?._id ||
												findTransaction?.[r]?.user,
											title: "wallet",
											createdAt: {
												$gte: date,
											},
										}
									);
								} catch (error) {
									console.log({ error: error.message });
								}

								var newHistory = new CgHistoryModel({
									transaction: findTransaction?.[r]?._id,
									user:
										findTransaction?.[r]?.user?._id ||
										findTransaction?.[r]?.user,
									prevBalance: findCgWallet?.volume,
									balance: findCgWallet?.volume + Number(volume),
									amount: volume,
									description: `${findPlanId?.network || ""} ${
										findPlanId?.allowance || ""
									}${findPlanId?.size || ""} CG Data Purchase Reversal`,
									item_id: wallet_item_id,
									domain: findTransaction?.[r]?.domain,
									channel: findTransaction?.[r]?.channel,
									deviceProperties: findTransaction?.[r]?.deviceProperties,
									usage: "data",
								});

								await newHistory?.save();
							}
						}
					}
					await manageWebhookCalls(
						findTransaction?.[r]?.user,
						findTransaction?.[r]?._id
					);
				}
				if (["delivered"]?.includes(data?.transactions?.status)) {
					if (
						moment
							.duration(
								moment(findTransaction?.[r]?.createdAt).diff(
									moment("01-08-2024")
								)
							)
							.asDays() <= 0
					) {
						let findWallet = await WalletModel.findOne({
							user: findTransaction?.[r]?.user,
						});

						let findWallHistory = await WalletHistory.findOne({
							transaction: findTransaction?.[r]?._id,
						});

						await WalletHistory.findByIdAndUpdate(
							findWallHistory?._id,
							{
								prevBalance: Number(findWallet?.available),
								balance:
									Number(findWallet?.available) -
									Number(findTransaction?.[r]?.amount),
							},
							{ new: true }
						);

						await TransactionModel.findByIdAndUpdate(
							findTransaction?.[r]?._id,
							{
								balance:
									Number(findWallet?.available) -
									Number(findTransaction?.[r]?.amount),
								prevBalance: Number(findWallet?.available),
								description: `Reversal ${findWallet?.description}`,
								status: true,
								statusText: "successful",
								properties: {
									...findTransaction?.[r]?.properties,
									resData: {
										...findTransaction?.[r]?.properties?.resData,
										code: 200,
									},
									token:
										resp?.data?.Token ||
										resp?.data?.token ||
										resBuy?.data?.purchased_code,
									unit:
										resp?.data?.Units || resp?.data?.units || resp?.data?.unit,
									dataRes: {
										...findTransaction?.[r]?.properties?.dataRes,
										code: 200,
										message: resp?.data?.response_description,
										msg: resp?.data?.response_description,
									},
									statusText: resp?.data?.response_description,
									status: true,
									purchased_code:
										resp?.data?.purchased_code ||
										resp?.data?.pins ||
										resp?.data?.data_pin ||
										null,
									data_pin:
										resp?.data?.Pin ||
										resp?.data?.cards ||
										resp?.data?.tokens ||
										resp?.data?.data_pin ||
										resp?.data?.pins ||
										resp?.data?.purchased_code ||
										null,
									token:
										resp?.data?.Token ||
										resp?.data?.token ||
										resBuy?.data?.purchased_code,
									unit:
										resp?.data?.Units || resp?.data?.units || resp?.data?.unit,
									dataRes: {
										...findTransaction?.[r]?.properties?.dataRes,
										code: 200,
										message: resp?.data?.response_description,
										msg: resp?.data?.response_description,
									},
									purchased_code:
										resp?.data?.purchased_code ||
										resp?.data?.pins ||
										resp?.data?.data_pin ||
										null,
									data_pin:
										resp?.data?.Pin ||
										resp?.data?.cards ||
										resp?.data?.tokens ||
										resp?.data?.data_pin ||
										resp?.data?.pins ||
										resp?.data?.purchased_code ||
										null,
								},
								code: 200,
								statusText: resp?.data?.response_description,
								status: true,
							},
							{ new: true }
						);

						let update =
							req?.userDomain === "test"
								? {
										test_available:
											Number(findWallet?.test_available) -
											Number(findTransaction?.[r]?.amount),
								  }
								: {
										available:
											Number(findWallet?.available) -
											Number(findTransaction?.[r]?.amount),
								  };

						await WalletModel.findOneAndUpdate(
							{ user: findTransaction?.[r]?.user },
							update,
							{
								new: true,
							}
						);
					} else {
						await TransactionModel.findByIdAndUpdate(
							findTransaction?.[r]?._id,
							{
								code: 200,
								properties: {
									...findTransaction?.[r]?.properties,
									resData: resp?.data,
									token:
										resp?.data?.Token ||
										resp?.data?.token ||
										resBuy?.data?.purchased_code,
									unit:
										resp?.data?.Units || resp?.data?.units || resp?.data?.unit,
									dataRes: {
										...findTransaction?.[r]?.properties?.dataRes,
										code: 200,
										message: resp?.data?.response_description,
										msg: resp?.data?.response_description,
									},
									purchased_code:
										resp?.data?.purchased_code ||
										resp?.data?.pins ||
										resp?.data?.data_pin ||
										null,
									data_pin:
										resp?.data?.Pin ||
										resp?.data?.cards ||
										resp?.data?.tokens ||
										resp?.data?.data_pin ||
										resp?.data?.pins ||
										resp?.data?.purchased_code ||
										null,
								},
								statusText: resp?.data?.response_description,
								status: true,
							}
						);
					}
					await manageWebhookCalls(
						findTransaction?.[r]?.user,
						findTransaction?.[r]?._id
					);
				}
			} catch (error) {
				console.log({ err: error?.response?.data }, { r });
			}
		}
	} catch (error) {
		console.log({ err: error.message });
	}
};

export const VtpassWebhookUpdate = async (req, res) => {
	try {
		console.log({
			query: req?.query,
			body: req?.body,
			headers: req?.headers,
			contents: req?.body?.data?.contents,
		});
		let findTransaction = await TransactionModel.findOne({
			provider: "vtpass",
			item_id: { $regex: req?.body?.data?.requestId, $options: "i" },
			code: 400,
		});
		let data = req?.body?.data?.contents,
			resp = req?.body;

		if (!findTransaction)
			return ErrorResponse(res, 400, "Transaction not found", "requestId");

		if (
			["failed", "reversal", "reversed"]?.includes(data?.transactions?.status)
		) {
			if (
				moment
					.duration(
						moment(findTransaction?.createdAt).diff(moment("01-08-2024"))
					)
					.asDays() <= 0
			) {
				await TransactionModel.findByIdAndUpdate(
					findTransaction?._id,
					{
						statusText: resp?.data?.response_description || "failed",
						properties: {
							...findTransaction?.properties,
							resData: {
								...findTransaction?.properties?.resData,
								code: 300,
							},
						},
						code: 300,
					},
					{ new: true }
				);
			} else {
				let wallet = await WalletModel.findOne({
					user: findTransaction?.user?._id || findTransaction?.user,
				});
				await TransactionModel.findByIdAndUpdate(findTransaction?._id, {
					code: 300,
					properties: {
						...findTransaction?.properties,
						resData: resp?.data,
					},
					statusText: resp?.data?.response_description || "failed",
					status: false,
				});
				let today = moment(moment().subtract(2, "hours"));
				let date = today.toISOString();

				if (findTransaction?.walletType === "MAIN_WALLET") {
					await WalletModel.findByIdAndUpdate(wallet?._id, {
						available: wallet?.available + findTransaction?.amount,
					});
					try {
						var wallet_item_id = await getSerialNo(
							null,
							WalletHistory,
							"WH|W",
							{
								user: findTransaction?.user?._id || findTransaction?.user,
								title: "wallet",
								createdAt: {
									$gte: date,
								},
							}
						);
					} catch (error) {
						console.log({ error: error.message });
					}

					let datum = {
						transaction: findTransaction?._id,
						user: findTransaction?.user?._id || findTransaction?.user,
						prevBalance: wallet?.available,
						balance: wallet?.available + Number(findTransaction?.amount),
						amount: findTransaction?.amount,
						item_id: wallet_item_id,
						domain: findTransaction?.domain,
						channel: findTransaction?.channel,
						deviceProperties: findTransaction?.deviceProperties,
						usage: findTransaction?.type,
						type: "credit",
					};

					if (findTransaction?.type === "electricity")
						datum = {
							...datum,
							description: `${findTransaction?.properties?.disco} Electricity Purchase Reversal`,
						};
					if (findTransaction?.type === "airtime")
						datum = {
							...datum,
							description: `${findTransaction?.properties?.network} Airtime Purchase Reversal`,
						};
					if (findTransaction?.type === "data") {
						var findPlanId = await DataPlanModel.findOne({
							planId: findTransaction?.properties?.planId?.toString(),
						}).populate("category biller");
						datum = {
							...datum,
							description: `${
								findPlanId?.network ||
								findTransaction?.transactionType ||
								findTransaction?.properties?.network ||
								""
							} ${findPlanId?.allowance || ""}${
								findPlanId?.size || ""
							} Data Purchase Reversal`,
						};
					}
					if (findTransaction?.type === "education")
						datum = {
							...datum,
							description: `${findTransaction?.properties?.type} Education Purchase Reversal`,
						};
					if (findTransaction?.type === "cables")
						datum = {
							...datum,
							description: `${findTransaction?.properties?.packagename} Cable Purchase Reversal`,
						};

					var newHistory = new WalletHistory({ ...datum });
					await newHistory?.save();
					console.log({ newHistory }, "main_wallet", {
						findTransaction,
					});
				} else if (findTransaction?.walletType === "CG_WALLET") {
					if (findTransaction?.type === "data") {
						var findPlanId = await DataPlanModel.findOne({
							planId: findTransaction?.properties?.planId?.toString(),
						}).populate("category biller");
						var volume;

						if (findPlanId?.size === "GB") volume = findPlanId?.allowance;
						else if (findPlanId?.size === "MB")
							volume = findPlanId?.allowance / 1000;
						else if (findPlanId?.size === "TB")
							volume = findPlanId?.allowance * 1000;

						var findCgWallet = await CgBalanceModel.findOne({
							user: findTransaction?.user?._id || findTransaction?.user,
							category: findPlanId?.category?._id,
						});
						let update1 = {
							volume: Number(findCgWallet?.volume) + Number(volume),
						};
						await CgBalanceModel.findByIdAndUpdate(findCgWallet?._id, update1, {
							new: true,
						});
						try {
							var wallet_item_id = await getSerialNo(
								null,
								CgHistoryModel,
								"CG|W",
								{
									user: findTransaction?.user?._id || findTransaction?.user,
									title: "wallet",
									createdAt: {
										$gte: date,
									},
								}
							);
						} catch (error) {
							console.log({ error: error.message });
						}

						var newHistory = new CgHistoryModel({
							transaction: findTransaction?._id,
							user: findTransaction?.user?._id || findTransaction?.user,
							prevBalance: findCgWallet?.volume,
							balance: findCgWallet?.volume + Number(volume),
							amount: volume,
							description: `${findPlanId?.network || ""} ${
								findPlanId?.allowance || ""
							}${findPlanId?.size || ""} CG Data Purchase Reversal`,
							item_id: wallet_item_id,
							domain: findTransaction?.domain,
							channel: findTransaction?.channel,
							deviceProperties: findTransaction?.deviceProperties,
							usage: "data",
						});

						await newHistory?.save();
					}
				}
			}
			await manageWebhookCalls(findTransaction?.user, findTransaction?._id);
		}
		if (["delivered"]?.includes(data?.transactions?.status)) {
			if (
				moment
					.duration(
						moment(findTransaction?.createdAt).diff(moment("01-08-2024"))
					)
					.asDays() <= 0
			) {
				let findWallet = await WalletModel.findOne({
					user: findTransaction?.user,
				});

				let findWallHistory = await WalletHistory.findOne({
					transaction: findTransaction?._id,
				});

				await WalletHistory.findByIdAndUpdate(
					findWallHistory?._id,
					{
						prevBalance: Number(findWallet?.available),
						balance:
							Number(findWallet?.available) - Number(findTransaction?.amount),
					},
					{ new: true }
				);

				await TransactionModel.findByIdAndUpdate(
					findTransaction?._id,
					{
						balance:
							Number(findWallet?.available) - Number(findTransaction?.amount),
						prevBalance: Number(findWallet?.available),
						description: `Reversal ${findWallet?.description}`,
						status: true,
						statusText: "successful",
						properties: {
							...findTransaction?.properties,
							resData: {
								...findTransaction?.properties?.resData,
								code: 200,
							},
							token:
								resp?.data?.Token ||
								resp?.data?.token ||
								resBuy?.data?.purchased_code,
							unit: resp?.data?.Units || resp?.data?.units || resp?.data?.unit,
							dataRes: {
								...findTransaction?.properties?.dataRes,
								code: 200,
								message: resp?.data?.response_description,
								msg: resp?.data?.response_description,
							},
							statusText: resp?.data?.response_description,
							status: true,
							purchased_code:
								resp?.data?.purchased_code ||
								resp?.data?.pins ||
								resp?.data?.data_pin ||
								null,
							data_pin:
								resp?.data?.Pin ||
								resp?.data?.cards ||
								resp?.data?.tokens ||
								resp?.data?.data_pin ||
								resp?.data?.pins ||
								resp?.data?.purchased_code ||
								null,
							token:
								resp?.data?.Token ||
								resp?.data?.token ||
								resBuy?.data?.purchased_code,
							unit: resp?.data?.Units || resp?.data?.units || resp?.data?.unit,
							dataRes: {
								...findTransaction?.properties?.dataRes,
								code: 200,
								message: resp?.data?.response_description,
								msg: resp?.data?.response_description,
							},
							purchased_code:
								resp?.data?.purchased_code ||
								resp?.data?.pins ||
								resp?.data?.data_pin ||
								null,
							data_pin:
								resp?.data?.Pin ||
								resp?.data?.cards ||
								resp?.data?.tokens ||
								resp?.data?.data_pin ||
								resp?.data?.pins ||
								resp?.data?.purchased_code ||
								null,
						},
						code: 200,
						statusText: resp?.data?.response_description,
						status: true,
					},
					{ new: true }
				);

				let update =
					req?.userDomain === "test"
						? {
								test_available:
									Number(findWallet?.test_available) -
									Number(findTransaction?.amount),
						  }
						: {
								available:
									Number(findWallet?.available) -
									Number(findTransaction?.amount),
						  };

				await WalletModel.findOneAndUpdate(
					{ user: findTransaction?.user },
					update,
					{
						new: true,
					}
				);
			} else {
				await TransactionModel.findByIdAndUpdate(findTransaction?._id, {
					code: 200,
					properties: {
						...findTransaction?.properties,
						resData: resp?.data,
						token:
							resp?.data?.Token ||
							resp?.data?.token ||
							resBuy?.data?.purchased_code,
						unit: resp?.data?.Units || resp?.data?.units || resp?.data?.unit,
						dataRes: {
							...findTransaction?.properties?.dataRes,
							code: 200,
							message: resp?.data?.response_description,
							msg: resp?.data?.response_description,
						},
						purchased_code:
							resp?.data?.purchased_code ||
							resp?.data?.pins ||
							resp?.data?.data_pin ||
							null,
						data_pin:
							resp?.data?.Pin ||
							resp?.data?.cards ||
							resp?.data?.tokens ||
							resp?.data?.data_pin ||
							resp?.data?.pins ||
							resp?.data?.purchased_code ||
							null,
					},
					statusText: resp?.data?.response_description,
					status: true,
				});
			}
			await manageWebhookCalls(findTransaction?.user, findTransaction?._id);
		}

		// try {
		// 	let mailSend = await mailProcessUser({
		// 		message: `${req?.body?.data?.requestId}`,
		// 		type: "notification",
		// 		email: "bimatech4ever@gmail.com",
		// 		subject: "VTPass Webhook",
		// 	});

		// 	if (!mailSend && typeof mailSend !== "undefined") {
		// 		console.log("mailing vtpass webhook");
		// 	}
		// } catch (error) {
		// 	console.log({ error: error.message }, "mailing vtpass webhook");
		// }

		res.json({ response: "success" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const updateRingoCronJobs = async () => {
	try {
		let findTransaction = await TransactionModel.find({
			code: 400,
			provider: "ringo",
			transactionType: { $nin: ["GLO_CG"] },
		});

		let tokenRingo = await BillerModel.findOne({
			billerId: { $regex: "ringo", $options: "i" },
		});

		for (let r = 0; r < findTransaction.length; r++) {
			try {
				var resp = await axios.post(
					"https://www.api.ringo.ng/api/b2brequery",
					{
						request_id: findTransaction?.[r]?.item_id,
					},
					{
						headers: {
							email: `${tokenRingo?.email || process.env.RINGO_EMAIL}`,
							password: `${tokenRingo?.password || process.env.RINGO_PASSWORD}`,
						},
					}
				);
				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
				console.log({ data });
				if (
					data?.status?.toString() === "300" ||
					data?.status?.toString() === "404"
				) {
					let wallet = await WalletModel.findOne({
						user: findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
					});
					await TransactionModel.findByIdAndUpdate(findTransaction?.[r]?._id, {
						code: 300,
						properties: {
							...findTransaction?.[r]?.properties,
							resData: data,
						},
						statusText: data?.message,
						status: false,
					});
					let today = moment(moment().subtract(2, "hours"));
					let date = today.toISOString();

					if (findTransaction?.[r]?.walletType === "MAIN_WALLET") {
						await WalletModel.findByIdAndUpdate(wallet?._id, {
							available: wallet?.available + findTransaction?.[r]?.amount,
						});
						try {
							var wallet_item_id = await getSerialNo(
								null,
								WalletHistory,
								"WH|W",
								{
									user:
										findTransaction?.[r]?.user?._id ||
										findTransaction?.[r]?.user,
									title: "wallet",
									createdAt: {
										$gte: date,
									},
								}
							);
						} catch (error) {
							console.log({ error: error.message });
						}

						let datum = {
							transaction: findTransaction?.[r]?._id,
							user:
								findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
							prevBalance: wallet?.available,
							balance: wallet?.available + Number(findTransaction?.[r]?.amount),
							amount: findTransaction?.[r]?.amount,
							item_id: wallet_item_id,
							domain: findTransaction?.[r]?.domain,
							channel: findTransaction?.[r]?.channel,
							deviceProperties: findTransaction?.[r]?.deviceProperties,
							usage: findTransaction?.[r]?.type,
							type: "credit",
						};

						if (findTransaction?.[r]?.type === "electricity")
							datum = {
								...datum,
								description: `${findTransaction?.[r]?.properties?.disco} Electricity Purchase Reversal`,
							};
						if (findTransaction?.[r]?.type === "airtime")
							datum = {
								...datum,
								description: `${findTransaction?.[r]?.properties?.network} Airtime Purchase Reversal`,
							};
						if (findTransaction?.[r]?.type === "data") {
							var findPlanId = await DataPlanModel.findOne({
								planId: findTransaction?.[r]?.properties?.planId?.toString(),
							}).populate("category biller");
							datum = {
								...datum,
								description: `${
									findPlanId?.network ||
									findTransaction?.[r]?.transactionType ||
									findTransaction?.[r]?.properties?.network ||
									""
								} ${findPlanId?.allowance || ""}${
									findPlanId?.size || ""
								} Data Purchase Reversal`,
							};
						}
						if (findTransaction?.[r]?.type === "education")
							datum = {
								...datum,
								description: `${findTransaction?.[r]?.properties?.type} Purchase Reversal`,
							};
						if (findTransaction?.[r]?.type === "cables")
							datum = {
								...datum,
								description: `${findTransaction?.[r]?.properties?.packagename} Cable Purchase Reversal`,
							};

						var newHistory = new WalletHistory({ ...datum });
						await newHistory?.save();
						console.log({ newHistory }, "main_wallet", {
							findTransaction: findTransaction?.[r],
						});
					} else if (findTransaction?.[r]?.walletType === "CG_WALLET") {
						if (findTransaction?.[r]?.type === "data") {
							var findPlanId = await DataPlanModel.findOne({
								planId: findTransaction?.[r]?.properties?.planId?.toString(),
							}).populate("category biller");
							var volume;

							if (findPlanId?.size === "GB") volume = findPlanId?.allowance;
							else if (findPlanId?.size === "MB")
								volume = findPlanId?.allowance / 1000;
							else if (findPlanId?.size === "TB")
								volume = findPlanId?.allowance * 1000;

							var findCgWallet = await CgBalanceModel.findOne({
								user:
									findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
								category: findPlanId?.category?._id,
							});
							let update1 = {
								volume: Number(findCgWallet?.volume) + Number(volume),
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
							try {
								var wallet_item_id = await getSerialNo(
									null,
									CgHistoryModel,
									"CG|W",
									{
										user:
											findTransaction?.[r]?.user?._id ||
											findTransaction?.[r]?.user,
										title: "wallet",
										createdAt: {
											$gte: date,
										},
									}
								);
							} catch (error) {
								console.log({ error: error.message });
							}

							var newHistory = new CgHistoryModel({
								transaction: findTransaction?.[r]?._id,
								user:
									findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
								prevBalance: findCgWallet?.volume,
								balance: findCgWallet?.volume + Number(volume),
								amount: volume,
								description: `${findPlanId?.network || ""} ${
									findPlanId?.allowance || ""
								}${findPlanId?.size || ""} CG Data Purchase Reversal`,
								item_id: wallet_item_id,
								domain: findTransaction?.[r]?.domain,
								channel: findTransaction?.[r]?.channel,
								deviceProperties: findTransaction?.[r]?.deviceProperties,
								usage: "data",
							});

							await newHistory?.save();
						}
					}
					await manageWebhookCalls(
						findTransaction?.[r]?.user,
						findTransaction?.[r]?._id
					);
				}
				if (data?.status?.toString() === "200") {
					await TransactionModel.findByIdAndUpdate(findTransaction?.[r]?._id, {
						code: 200,
						properties: {
							...findTransaction?.[r]?.properties,
							resData: data,
							token: data?.token,
							unit: data?.unit,
							dataRes: {
								...findTransaction?.[r]?.properties?.dataRes,
								code: 200,
								message: data?.message,
							},
							statusText: data?.message,
							status: true,
						},
						statusText: data?.message,
						status: true,
					});
					await manageWebhookCalls(
						findTransaction?.[r]?.user,
						findTransaction?.[r]?._id
					);
				}
			} catch (error) {
				console.log(error.message);
			}
		}
	} catch (error) {
		console.log({ err: error.message });
	}
};

export const FilterDataCurrent = () => {
	currentUsers = currentUsers?.filter(
		it => moment.duration(moment(it?.time).diff(moment())).asMinutes() > 5
	);
};

export const updateDeluxeintricateCronJobs = async () => {
	try {
		let findTransaction = await TransactionModel.find({
			code: 400,
			provider: "deluxeintricate",
		});

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "deluxeintricate", $options: "i" },
		});

		for (let r = 0; r < findTransaction.length; r++) {
			try {
				var resp = await axios.get(
					"https://api.deluxeintricate.com/v1/initiate/index",
					{
						headers: {
							Accesstoken: `Bearer ${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.DELUXEINTRICATE_KEY
							}`,
						},
						params: {
							txn_ref: findTransaction?.[r]?.reference,
							product: "recharge_card",
						},
					}
				);
				// const response = await fetch(
				// 	"https://api.deluxeintricate.com/v1/initiate/index",
				// 	{
				// 		method: "GET",
				// 		headers: {
				// 			"Content-Type": "application/json",
				// 			"Accesstoken": `Bearer ${
				// 				tokenBiller?.apiKey
				// 					? tokenBiller?.apiKey
				// 					: process.env.DELUXEINTRICATE_KEY
				// 			}`,
				// 		},
				// 		body: JSON.stringify({
				// 			txn_ref: findTransaction?.[r]?.reference,
				// 			product: "recharge_card",
				// 		}),
				// 	}
				// );
				// const responseData = await response.json();

				// var resp = {
				// 	data: responseData,
				// };
				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
				console.log({ data, resp: resp?.data });
				if (data?.status?.toString() === "failed") {
					let wallet = await WalletModel.findOne({
						user: findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
					});
					await TransactionModel.findByIdAndUpdate(findTransaction?.[r]?._id, {
						code: 300,
						properties: {
							...findTransaction?.[r]?.properties,
							resData: data,
						},
						statusText: resp?.data?.response,
						status: false,
					});
					let today = moment(moment().subtract(2, "hours"));
					let date = today.toISOString();

					if (findTransaction?.[r]?.walletType === "MAIN_WALLET") {
						await WalletModel.findByIdAndUpdate(wallet?._id, {
							available: wallet?.available + findTransaction?.[r]?.amount,
						});
						try {
							var wallet_item_id = await getSerialNo(
								null,
								WalletHistory,
								"WH|W",
								{
									user:
										findTransaction?.[r]?.user?._id ||
										findTransaction?.[r]?.user,
									title: "wallet",
									createdAt: {
										$gte: date,
									},
								}
							);
						} catch (error) {
							console.log({ error: error.message });
						}

						let datum = {
							transaction: findTransaction?.[r]?._id,
							user:
								findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
							prevBalance: wallet?.available,
							balance: wallet?.available + Number(findTransaction?.[r]?.amount),
							amount: findTransaction?.[r]?.amount,
							item_id: wallet_item_id,
							domain: findTransaction?.[r]?.domain,
							channel: findTransaction?.[r]?.channel,
							deviceProperties: findTransaction?.[r]?.deviceProperties,
							usage: findTransaction?.[r]?.type,
							type: "credit",
						};

						if (findTransaction?.[r]?.type === "electricity")
							datum = {
								...datum,
								description: `${findTransaction?.[r]?.properties?.disco} Electricity Purchase Reversal`,
							};
						if (findTransaction?.[r]?.type === "airtime")
							datum = {
								...datum,
								description: `${findTransaction?.[r]?.properties?.network} Airtime Purchase Reversal`,
							};
						if (findTransaction?.[r]?.type === "airtime_pin")
							datum = {
								...datum,
								description: `${findTransaction?.[r]?.properties?.network} Airtime Pin Purchase Reversal`,
							};
						if (findTransaction?.[r]?.type === "data") {
							var findPlanId = await DataPlanModel.findOne({
								planId: findTransaction?.[r]?.properties?.planId?.toString(),
							}).populate("category biller");
							datum = {
								...datum,
								description: `${
									findPlanId?.network ||
									findTransaction?.[r]?.transactionType ||
									findTransaction?.[r]?.properties?.network ||
									""
								} ${findPlanId?.allowance || ""}${
									findPlanId?.size || ""
								} Data Purchase Reversal`,
							};
						}
						if (findTransaction?.[r]?.type === "education")
							datum = {
								...datum,
								description: `${findTransaction?.[r]?.properties?.type} Purchase Reversal`,
							};
						if (findTransaction?.[r]?.type === "cables")
							datum = {
								...datum,
								description: `${findTransaction?.[r]?.properties?.packagename} Cable Purchase Reversal`,
							};

						var newHistory = new WalletHistory({ ...datum });
						await newHistory?.save();
						console.log({ newHistory }, "main_wallet", {
							findTransaction: findTransaction?.[r],
						});
					} else if (findTransaction?.[r]?.walletType === "CG_WALLET") {
						if (findTransaction?.[r]?.type === "data") {
							var findPlanId = await DataPlanModel.findOne({
								planId: findTransaction?.[r]?.properties?.planId?.toString(),
							}).populate("category biller");
							var volume;

							if (findPlanId?.size === "GB") volume = findPlanId?.allowance;
							else if (findPlanId?.size === "MB")
								volume = findPlanId?.allowance / 1000;
							else if (findPlanId?.size === "TB")
								volume = findPlanId?.allowance * 1000;

							var findCgWallet = await CgBalanceModel.findOne({
								user:
									findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
								category: findPlanId?.category?._id,
							});
							let update1 = {
								volume: Number(findCgWallet?.volume) + Number(volume),
							};
							await CgBalanceModel.findByIdAndUpdate(
								findCgWallet?._id,
								update1,
								{
									new: true,
								}
							);
							try {
								var wallet_item_id = await getSerialNo(
									null,
									CgHistoryModel,
									"CG|W",
									{
										user:
											findTransaction?.[r]?.user?._id ||
											findTransaction?.[r]?.user,
										title: "wallet",
										createdAt: {
											$gte: date,
										},
									}
								);
							} catch (error) {
								console.log({ error: error.message });
							}

							var newHistory = new CgHistoryModel({
								transaction: findTransaction?.[r]?._id,
								user:
									findTransaction?.[r]?.user?._id || findTransaction?.[r]?.user,
								prevBalance: findCgWallet?.volume,
								balance: findCgWallet?.volume + Number(volume),
								amount: volume,
								description: `${findPlanId?.network || ""} ${
									findPlanId?.allowance || ""
								}${findPlanId?.size || ""} CG Data Purchase Reversal`,
								item_id: wallet_item_id,
								domain: findTransaction?.[r]?.domain,
								channel: findTransaction?.[r]?.channel,
								deviceProperties: findTransaction?.[r]?.deviceProperties,
								usage: "data",
							});

							await newHistory?.save();
						}
					}
					await manageWebhookCalls(
						findTransaction?.[r]?.user,
						findTransaction?.[r]?._id
					);
				}
				if (data?.status?.toString() === "200") {
					await TransactionModel.findByIdAndUpdate(findTransaction?.[r]?._id, {
						code: 200,
						properties: {
							...findTransaction?.[r]?.properties,
							resData: data,
							token: data?.token,
							unit: data?.unit,
							data_pin: data?.recharge_card,
							dataRes: {
								...findTransaction?.[r]?.properties?.dataRes,
								code: 200,
								message: resp?.data?.response,
							},
							statusText: resp?.data?.response,
							status: true,
						},
						statusText: resp?.data?.response,
						status: true,
					});
					await manageWebhookCalls(
						findTransaction?.[r]?.user,
						findTransaction?.[r]?._id
					);
				}
			} catch (error) {
				console.log(error.message);
			}
		}
	} catch (error) {
		console.log({ err: error.message });
	}
};