import { isValidObjectId } from "../Middlewares/Auth.js";
import {
	ErrorResponse,
	getUniquePasscode,
	numberWithCommas,
} from "../Middlewares/ClassExports.cjs";
import CategoryModel from "../Models/CategoryModel.js";
import EducationPlanModel from "../Models/EducationPlanModel.js";
import { validationResult } from "express-validator";
import { dataValidationControl } from "./UserController.js";
import ContentModel from "../Models/ContentModel.js";
import ProductModel from "../Models/ProductModel.js";
import BillerModel from "../Models/BillerModel.js";
import TransactionModel from "../Models/TransactionModel.js";
import axios from "axios";
import { getSerialNo } from "./DataController.js";
import WalletModel from "../Models/WalletModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import SettingsModel from "../Models/SettingsModel.js";
import UseCaseModel from "../Models/UseCaseModel.js";
import { referralSystem } from "./ElectricityController.js";
import bcrypt from "bcryptjs";
import { client } from "../Server.js";
import moment from "moment";
import EducationPinModel from "../Models/EducationPinModel.js";
import EnvAlt from "../Models/EnvAlt.js";

export const createEducationPlan = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let {
			type,
			price,
			resellerPrice,
			standalonePrice,
			topuserPrice,
			category,
			image,
			apiPrice,
		} = req.body;

		var finalData = [],
			savedData = [],
			errArr = [];

		if (Number(price) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid price, kindly double check",
				"price"
			);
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
		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await dataValidationControl(
			res,
			[image],
			finalData,
			savedData,
			errArr,
			"image"
		);

		let findInPlan = await EducationPlanModel.findOne({
			type: type?.toUpperCase(),
			category,
		});

		if (findInPlan)
			return ErrorResponse(res, 400, "Education Plan with same type exist", [
				"type",
			]);

		let newEducation = new EducationPlanModel({
			price,
			type: type?.toUpperCase(),
			resellerPrice,
			standalonePrice,
			topuserPrice,
			category,
			image: savedData?.[0],
			apiPrice,
		});

		await newEducation?.save();

		for (let f = 0; f < savedData.length; f++) {
			try {
				await ContentModel.findByIdAndUpdate(
					savedData[f],
					{
						reference: newEducation?._id,
						user: req?.user?._id,
					},
					{ new: true }
				);
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}
		}

		let getNew = await EducationPlanModel.findById(newEducation?._id).populate(
			"category"
		);

		res.json({
			msg: "Education plan successfully created",
			data: getNew,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const updateEducationPlan = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let {
				price,
				enabler,
				resellerPrice,
				topuserPrice,
				image,
				apiPrice,
				standalonePrice,
			} = req.body,
			{ id } = req?.params;

		var finalData = [],
			savedData = [],
			errArr = [];

		if (Number(price) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid price, kindly double check",
				"price"
			);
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

		if (!image?._id) {
			await dataValidationControl(
				res,
				[image],
				finalData,
				savedData,
				errArr,
				"image"
			);
		}

		let valueArr = ["disable", "enable"];

		if (enabler)
			if (!valueArr?.includes(enabler))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Request type not valid",
						param: "enabler",
						suggestions: valueArr,
					},
				]);

		let checkId = isValidObjectId(id);
		if (!checkId) return ErrorResponse(res, 400, "Education Plan not found");

		let findThisIn = await EducationPlanModel.findOne({
			_id: id,
			domain: req?.userDomain,
		});

		if (!findThisIn) return ErrorResponse(res, 400, "Education Plan not found");

		await EducationPlanModel.findByIdAndUpdate(
			findThisIn?._id,
			{
				price: Number(price) || Number(findThisIn?.price),
				resellerPrice:
					Number(resellerPrice) || Number(findThisIn?.resellerPrice),
				standalonePrice:
					Number(standalonePrice) || Number(findThisIn?.standalonePrice),
				apiPrice: Number(apiPrice) || Number(findThisIn?.apiPrice),
				topuserPrice: Number(topuserPrice) || Number(findThisIn?.topuserPrice),
				enabler: enabler || findThisIn?.enabler,
				image: !image?._id ? savedData?.[0] : findThisIn?.image,
			},
			{ new: true }
		);

		if (!image?._id) {
			for (let f = 0; f < savedData.length; f++) {
				try {
					await ContentModel.findByIdAndUpdate(
						savedData[f],
						{
							reference: findThisIn?._id,
							user: req?.user?._id,
						},
						{ new: true }
					);
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message);
				}
			}
		}

		let getNew = await EducationPlanModel.findById(id).populate("category");

		res.json({
			msg: "Education Plan successfully updated",
			data: getNew,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteEducationPlan = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params;

		let checkId = isValidObjectId(id);
		if (!checkId) return ErrorResponse(res, 400, "Education Plan not found");

		let findThisIn = await EducationPlanModel.findOne({
			_id: id,
			domain: req?.userDomain,
		});

		if (!findThisIn) return ErrorResponse(res, 400, "Education Plan not found");

		await EducationPinModel.deleteMany({ type: findThisIn?._id });

		await EducationPlanModel.findByIdAndDelete(findThisIn?._id, { new: true });

		res.json({
			msg: "Education Plan successfully deleted",
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getEducationPlans = async (req, res) => {
	try {
		let find = {};
		if (!req?.url?.includes("/direct-education")) find = { enabler: "enable" };
		let totalEducation = await EducationPlanModel.find(find)
			.sort("-createdAt")
			.populate("category")
			.select(
				req?.userAuth === "api"
					? "topuserPrice type price resellerPrice image apiPrice standalonePrice"
					: ""
			);

		var returnedData = [];

		for (let d = 0; d < totalEducation.length; d++) {
			if (req?.userAuth === "api") {
				let datum = {
					price:
						req?.user?.privilege === "standalone"
							? totalEducation?.[d]?.standalonePrice ||
							  totalEducation?.[d]?.apiPrice ||
							  totalEducation?.[d]?.resellerPrice ||
							  totalEducation?.[d]?.price
							: totalEducation?.[d]?.apiPrice ||
							  totalEducation?.[d]?.resellerPrice ||
							  totalEducation?.[d]?.price,
					image: totalEducation?.[d]?.image,
					type: totalEducation?.[d]?.type,
				};
				let price = totalEducation?.[d]?.price;
				if (
					Number(totalEducation?.[d]?.apiPrice) &&
					Number(totalEducation?.[d]?.apiPrice > 0)
				)
					price = totalEducation?.[d]?.apiPrice;
				else if (
					req?.user?.privilege === "standalone" &&
					Number(totalEducation?.[d]?.standalonePrice) &&
					Number(totalEducation?.[d]?.standalonePrice > 0)
				)
					price = totalEducation?.[d]?.standalonePrice;
				else if (
					Number(totalEducation?.[d]?.resellerPrice) &&
					Number(totalEducation?.[d]?.resellerPrice > 0)
				)
					price = totalEducation?.[d]?.resellerPrice;
				returnedData?.push({ ...datum, price });
			} else {
				returnedData?.push(totalEducation?.[d]);
			}
		}
		let newSorted = [];

		if (req?.user?.isAdmin) {
			for (let g = 0; g < totalEducation.length; g++) {
				let findAll = await EducationPinModel.find({
					type: totalEducation?.[g]?._id,
				}).populate(
					"type boughtBy",
					"type _id lastName firstName email avatar"
				);
				newSorted = [...newSorted, ...findAll];
			}
		}
		let sender = {
			msg: "Education plans successfully retrieved",
			data: returnedData,
			pins: newSorted,
		};
		if (!req?.user?.isAdmin || req?.userAuth === "api") delete sender?.pins;

		let success = client.set(
			`${req?.method}${req?.originalUrl}`,
			sender,
			60 * 20
		);

		res.json(sender);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const generateEducationPin = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();

		if (req?.user?.privilege !== "superadmin")
			if (usecase?.[0]?.education !== "enable")
				return ErrorResponse(
					res,
					400,
					"This service is currently not available, please try again later",
					"education"
				);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { type, numberOfPin, subType, jambID, pin, apiRefId, callbackUrl } =
			req?.body;

		if (type?.toUpperCase() === "JAMB") {
			let subTypeArr = ["utme", "de"];
			if (!subTypeArr?.includes(subType?.toLowerCase()))
				return ErrorResponse(res, 400, "", "", [
					{
						msg: "Sub type invalid",
						param: "subType",
						suggestions: subTypeArr,
					},
				]);

			if (!jambID) return ErrorResponse(res, 400, "Jamb ID required", "jambID");
		}

		let productCheck = await ProductModel.findOne({ name: "education" });

		let findType = await EducationPlanModel.findOne({
			type: type?.toUpperCase(),
		});

		if (!findType)
			return ErrorResponse(
				res,
				400,
				"Plan not found, kindly double check",
				"type"
			);

		var findPlanId = await CategoryModel.findOne({
			product: productCheck?._id,
			_id: findType?.category,
		}).populate("biller");

		if (!findPlanId)
			return ErrorResponse(
				res,
				400,
				"Plan Id not found, kindly double check",
				"planId"
			);

		if (req?.user?.privilege !== "superadmin")
			if (findPlanId?.enabler !== "enable")
				return ErrorResponse(
					res,
					400,
					"Service is not available at the moment, kindly check back later",
					"type"
				);

		if (Number(numberOfPin) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid numberOfPin, kindly double check",
				"numberOfPin"
			);

		let nameType = "",
			resBuy,
			dataRes;
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("ringo")) {
			nameType = "ringo";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("vtpass")) {
			nameType = "vtpass";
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
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("maskawasub")) {
			nameType = "maskawasub";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("inhouse")) {
			nameType = "inhouse";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("teetop")) {
			nameType = "teetop";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("vickybest")) {
			nameType = "vickybest";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("kemtech")) {
			nameType = "kemtech";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("moavoxpay")) {
			nameType = "moavoxpay";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("easyaccess")) {
			nameType = "easyaccess";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("uzobest")) {
			nameType = "uzobest";
		}
		if (
			["bello-ventures", "sirpdata", "fordlink", "mercyfound"]?.includes(
				findPlanId?.biller?.billerId?.toLowerCase()
			)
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

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});

		var amount = findType?.price;

		if (
			req?.user?.privilege === "standalone" &&
			Number(findType?.standalonePrice) > 0
		) {
			amount = Number(findType?.standalonePrice);
		}
		if (
			req?.user?.privilege === "reseller" &&
			Number(findType?.resellerPrice) > 0
		) {
			amount = Number(findType?.resellerPrice);
		}
		if (req?.user?.privilege === "reseller") {
			if (req?.userAuth === "api" && findType?.apiPrice)
				amount = Number(findType?.apiPrice);
		}
		if (
			req?.user?.privilege === "topuser" &&
			Number(findType?.topuserPrice) > 0
		)
			amount = Number(findType?.topuserPrice);
		if (
			req?.user?.privilege === "superadmin" &&
			Number(findType?.topuserPrice) > 0
		)
			amount = Number(findType?.topuserPrice);

		var wallet = await WalletModel.findOne({ user: req?.user?._id }),
			findData = await EducationPinModel.find({
				type: findType?._id,
				isBought: false,
			}),
			newData = findData?.slice(0, Number(numberOfPin)),
			factorPrice = Number(amount) * Number(numberOfPin);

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

		if (req?.userDomain === "test") {
			if (Number(factorPrice) > Number(wallet?.test_available))
				return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
		}

		if (req?.userDomain === "live") {
			if (Number(factorPrice) > Number(wallet?.available))
				return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
		}

		if (nameType === "inhouse") {
			if (Number(numberOfPin) > findData?.length)
				return ErrorResponse(res, 400, "", "", [
					{
						msg: req?.user?.isAdmin
							? `Insufficient exam pin: ${findData?.length} available`
							: "Service currently not available, please try again later",
						param: "numberOfPin",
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

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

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
								: `Insufficient fund on ${nameType} account`,
					},
				]);
		}
		var ringoPrice;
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

			try {
				var resp = await axios.post(
					"https://www.api.ringo.ng/api/agent/p2",
					{
						serviceCode: "WAV",
						type,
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
				var data = resp?.data?.data || resp?.data;
				if (data?.status !== "200") {
					return ErrorResponse(
						res,
						400,
						data?.message || "Service unavailable",
						type
					);
				}

				if (data?.product?.availability < numberOfPin) {
					return ErrorResponse(res, 400, "Service unavailable", type);
				}
				if (data?.type?.toUpperCase() !== type?.toUpperCase()) {
					return ErrorResponse(res, 400, "Service unavailable", type);
				}
				ringoPrice = data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}
		}

		if (nameType === "honourworld") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "honourworld", $options: "i" },
			});
			try {
				var resp = await axios.get("/wallet/manage-wallet-balance", {
					headers: {
						Authorization: `Bearer ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.HONOURWORLD_API_KEY
						}`,
					},
					baseURL:
						// ? process.env.HONOURWORLD_API_ENDPOINT2 ||
						//   process.env.HONOURWORLD_API_ENDPOINT
						envAlt?.honourworldApiEndpoint ||
						"https://api.honourworld.com/api/v2",
				});

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}

			if (data?.balance)
				if (Number(data?.balance) < Number(factorPrice))
					return ErrorResponse(res, 400, null, null, [
						{
							msg: "Service is not available at the moment, kindly check back later",
							param: "biller",
							details:
								req?.userAuth === "api"
									? ""
									: "Insufficient fund on honourworld account",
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

		let today = moment(moment().subtract(24, "hours"));
		let date = today.toISOString();

		try {
			var item_id = await getSerialNo(res, TransactionModel, "TN|ED", {
				user: req?.user?._id,
				type: "education",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let update1 =
			req?.userDomain === "test"
				? { $inc: { test_available: -Number(factorPrice) } }
				: { $inc: { available: -Number(factorPrice) } };
		await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);

		if (req?.userDomain === "live") {
			if (nameType === "vtpass") {
				let variation_code, serviceID;
				try {
					serviceID = "jamb";
					if (findPlanId?.categoryId?.toLowerCase()?.includes("jamb")) {
						serviceID = "jamb";
					}
					if (findPlanId?.categoryId?.toLowerCase()?.includes("waec")) {
						serviceID = "waec";
					}
					if (
						findPlanId?.categoryId?.toLowerCase()?.includes("waec_registration")
					) {
						serviceID = "waec-registration";
					}
					console.log({ serviceID });
					let url =
						process.env?.MY_ENV === "production"
							? `https://vtpass.com/api/service-variations?serviceID=${serviceID}`
							: `https://sandbox.vtpass.com/api/service-variations?serviceID=${serviceID}`;

					let resp = await axios.get(url, {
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
					});
					console.log({
						datum: resp?.data,
						datum2: resp?.data?.content?.varations,
					});
					var data = resp?.data?.content?.varations;
					let findIt = data?.find(item =>
						item?.variation_code?.includes(
							type?.toUpperCase() !== "JAMB"
								? serviceID === "waec"
									? serviceID
									: "waec-registra"
								: subType
						)
					);
					variation_code = findIt?.variation_code;
					console.log({ findIt, variation_code });

					console.log({ education: resp?.data }, nameType);
					if (resp?.data?.content?.error) {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						console.log({ errorAPI: resp?.data }, "education", nameType);
						let er = resp?.data?.content?.error;
						return ErrorResponse(res, 400, null, null, null, {
							error: [
								{
									param: `education-${nameType}`,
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
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update1 =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					let resErr = error.response?.data;
					console.log({ errorAPI: resErr }, "education", nameType, {
						main: resErr?.content?.errors,
					});
					let er = resErr?.message ? resErr?.message : error?.message;
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code ? resErr?.code : 300,
						error: [
							{
								param: `education-${nameType}`,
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

				try {
					resBuy = await axios.post(
						process.env?.MY_ENV === "production"
							? `https://vtpass.com/api/pay`
							: `https://sandbox.vtpass.com/api/pay`,
						{
							serviceID,
							variation_code,
							request_id: item_id?.slice(item_id?.lastIndexOf("|") + 1),
							quantity: Number(numberOfPin),
							phone: req?.user?.telephone,
							billersCode: jambID,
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
					console.log({ education: resBuy?.data }, nameType);

					if (
						!["delivered", "pending"]?.includes(
							resBuy?.data?.content?.transactions?.status
						)
					) {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								numberOfPin,
								subType,
								jambID,
								type,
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
							description: `${type} education purchase of NGN ${factorPrice} for ${numberOfPin}`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "education", nameType);
						let er = dataRes?.msg;
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `education-${nameType}`,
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
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update1 =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					let resErr = error.response?.data;
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "education",
						deviceProperties: req?.deviceInfo,
						properties: {
							type,
							numberOfPin,
							subType,
							jambID,
							type,
							amount: factorPrice,
							resData: resErr,
						},
						transactionType: findPlanId?.categoryId,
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
						description: `${type} education purchase of NGN ${factorPrice} for ${numberOfPin}`,
						code: resErr?.code ? resErr?.code : 300,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					console.log({ errorAPI: resErr }, "education", nameType, {
						main: resErr?.content?.errors,
					});
					let er = resErr?.message ? resErr?.message : error?.message;
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code ? resErr?.code : 300,
						reference: item_id,
						error: [
							{
								param: `education-${nameType}`,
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

			if (
				[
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
							? `https://thechosendata.com/api/epin/`
							: nameType === "husmo"
							? `https://husmodataapi.com/api/epin/`
							: nameType === "datastation"
							? `${
									envAlt?.datastationUrl ||
									process.env.DATASTATION_URL ||
									"https://datastation.com.ng"
							  }/api/epin/`
							: nameType === "datamesolution"
							? `https://datamesolution.com/api/epin/`
							: nameType === "kvdata"
							? `https://kvdata.net/api/epin/`
							: nameType === "gladtidingsdata"
							? `https://gladtidingsdata.com/api/epin/`
							: nameType === "geodnatechsub"
							? `https://geodnatechsub.com/api/epin/`
							: nameType === "bello-ventures"
							? `https://bello-ventures.com/api/epin/`
							: nameType === "fordlink"
							? `https://fordlink.net/api/epin/`
							: nameType === "uzobestgsm"
							? `https://uzobestgsm.com/api/epin/`
							: nameType === "rossytechs"
							? `https://rossytechs.com/api/epin/`
							: nameType === "maskawasub"
							? `https://maskawasub.com/api/epin/`
							: `https://www.rpidatang.com/api/epin/`,
						{
							exam_name: findPlanId?.categoryId?.split("_")[0],
							quantity: numberOfPin,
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
					if (nameType === "chosen")
						dataRes = {
							code:
								resBuy?.data?.code === 200
									? 200
									: resBuy?.data?.code === 424
									? 300
									: 400,
							reference: resBuy?.data?.data?.ref,
							message: resBuy?.data?.data?.msg,
						};
					else {
						let message = resBuy?.data?.api_response?.split(". ");
						dataRes = {
							code:
								resBuy?.data?.Status?.toLowerCase() === "successful"
									? 200
									: resBuy?.data?.Status?.toLowerCase() === "pending"
									? 400
									: 300,
							reference: resBuy?.data?.ident,
							message: message?.[0] || message,
						};

						if (resBuy?.data?.Status?.toLowerCase() === "failed") {
							// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? { $inc: { test_available: Number(factorPrice) } }
									: { $inc: { available: Number(factorPrice) } };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
							var newTransactionFailed = new TransactionModel({
								item_id,
								provider: nameType,
								user: req?.user?._id,
								type: "education",
								transactionType: findPlanId?.categoryId,
								deviceProperties: req?.deviceInfo,
								properties: {
									type,
									subType,
									jambID,
									numberOfPin,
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
								description: `${type} education pin purchase of NGN ${numberWithCommas(
									Number(factorPrice).toFixed(2)
								)} for numberOfPin: ${numberOfPin}`,
								code: dataRes?.code,
								apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
								callbackUrl:
									callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
							});
							newTransactionFailed?.save();

							console.log({ errorAPI: resBuy?.data }, "education", nameType);
							let er = resBuy?.data?.api_response;
							return ErrorResponse(res, 400, null, null, null, {
								code: newTransactionFailed?.code,
								reference: item_id,
								error: [
									{
										param: `education-${nameType}`,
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
					console.log({ education: resBuy?.data }, nameType);
				} catch (error) {
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

					let update1 =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					let resErr = error.response?.data;
					console.log({ errorAPI: resErr }, "education", nameType);

					if (["rpi", "husmo"]?.includes(nameType)) {
						let message = resErr?.api_response?.split(". ");
						dataRes = {
							code:
								resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
							reference: resErr?.data?.ident,
							message: Array?.isArray(message)
								? message?.[0] || message?.toString()
								: resErr?.api_response || "failed",
						};
					}
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "education",
						transactionType: findPlanId?.categoryId,
						deviceProperties: req?.deviceInfo,
						properties: {
							type,
							subType,
							jambID,
							numberOfPin,
							dataRes:
								nameType === "chosen"
									? {
											code: resErr?.code === 424 ? 300 : 400,
											reference: item_id,
											msg: resErr?.error?.[0],
									  }
									: dataRes,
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
							nameType === "chosen"
								? resErr?.reference
									? resErr?.reference
									: dataRes?.reference
								: item_id,
						statusText:
							nameType === "chosen"
								? resErr?.error?.[0]
									? resErr?.error?.[0]
									: dataRes?.message
								: "failed",
						code:
							nameType === "chosen"
								? resErr?.code === 424
									? 300
									: 400
								: dataRes?.code
								? dataRes?.code
								: 300,
						description: `${type} education pin purchase of NGN ${numberWithCommas(
							Number(factorPrice).toFixed(2)
						)} for numberOfPin: ${numberOfPin}`,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					let er = resErr?.error
						? resErr?.error?.[0]
						: error?.message
						? error?.message
						: error;
					return ErrorResponse(res, 400, null, null, null, {
						code: newTransactionFailed?.code,
						reference: item_id,
						error: [
							{
								param: `education-${nameType}`,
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
						`/education/buy`,
						{ numberOfPin, type },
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
										: nameType === "kemtech"
										? `Bearer ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.KEMTECH_API_KEY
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
									: nameType === "moavoxpay"
									? envAlt?.moavoxpayApiEndpoint ||
									  process.env.MOAVOXPAY_API_ENDPOINT
									: nameType === "mercyfound"
									? envAlt?.mercyfoundApiEndpoint ||
									  process.env.MERCYFOUND_API_ENDPOINT
									: nameType === "kemtech"
									? envAlt?.kemtechApiEndpoint ||
									  process.env.KEMTECH_API_ENDPOINT
									: "",
						}
					);

					resBuy = resOne?.data;
					console.log(
						{
							education: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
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
						msg: resBuy?.data?.message,
					};

					if (resBuy?.data?.code?.toString() === "300") {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							deviceProperties: req?.deviceInfo,
							properties: {
								amount: factorPrice,
								mainAmount: amount,
								numberOfPin,
								type,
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
							reference: resBuy?.data?.reference
								? resBuy?.data?.reference
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${type} education pin purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for numberOfPin: ${numberOfPin}`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});

						newTransactionFailed?.save();
						console.log({ errorAPI: resBuy?.data }, "education");
						let er = resBuy?.data?.message;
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
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update1 =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					let resErr = error.response?.data;
					var newTransactionFailed = new TransactionModel({
						transactionType: findPlanId?.categoryId,

						provider: nameType,
						item_id,
						user: req?.user?._id,
						deviceProperties: req?.deviceInfo,
						type: "education",
						properties: {
							amount: factorPrice,
							mainAmount: amount,
							numberOfPin,
							type,
							resData: resErr,
						},
						status: false,
						code: resErr?.code ? resErr?.code : 300,
						reference: resErr?.reference
							? resErr?.reference
							: getUniquePasscode(10),
						statusText: resErr?.message ? resErr?.message : "failed",
						description: `${type} education pin purchase of NGN ${numberWithCommas(
							Number(factorPrice).toFixed(2)
						)} for numberOfPin: ${numberOfPin}`,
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

					console.log(
						{ errorAPI: resErr, message: error?.message },
						"education"
					);
					let er = resErr?.error?.[0]?.msg || resErr?.message || error?.message;
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code,
						reference: item_id,
						error: [
							{
								param: `education-${nameType}`,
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

			if (nameType === "inhouse") {
				try {
					if (Number(numberOfPin) > findData?.length)
						return ErrorResponse(res, 400, "", "", [
							{
								msg: ["agent", "superadmin"]?.includes(req?.user?.privilege)
									? `Insufficient exam pin: ${findData?.length} available`
									: "Service currently not available, please try again later",
								param: "numberOfPin",
							},
						]);

					resBuy = {
						data: {
							code: 200,
							reference: item_id,
							message: "Purchase successful",
							Pin: [...newData?.map(item => item?.pin)],
						},
					};
					console.log({ education: resBuy?.data, nameType });
				} catch (error) {
					let resErr = error.response?.data;
					console.log({ errorAPI: resErr }, "education");
					let er = resErr?.message || error?.message;
					return ErrorResponse(
						res,
						400,
						er === "Server Error"
							? "Service currently unavailable, try again later"
							: er,
						"honourworld"
					);
				}
			}

			if (nameType === "easyaccess") {
				try {
					let url = "";
					if (type?.toLowerCase() === "waec")
						url = "https://easyaccess.com.ng/api/waec_v2.php";
					if (type?.toLowerCase() === "neco")
						url = "https://easyaccess.com.ng/api/neco_v2.php";
					if (type?.toLowerCase() === "nabteb")
						url = "https://easyaccess.com.ng/api/nabteb_v2.php";
					if (type?.toLowerCase() === "nbais")
						url = "https://easyaccess.com.ng/api/nbais_v2.php";
					resBuy = await axios.post(
						url,
						{
							client_reference: item_id,
							no_of_pins: numberOfPin,
						},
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
					console.log({ education: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "300") {
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							deviceProperties: req?.deviceInfo,
							properties: {
								mainAmount: amount,
								numberOfPin,
								type,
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
							reference: resBuy?.data?.reference_no
								? resBuy?.data?.reference_no
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${type} Pin Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for numberOfPin: ${numberOfPin}`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						console.log({ errorAPI: resBuy?.data }, "education", nameType);
						let er = resBuy?.data?.message;
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									path: `education-${nameType}`,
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
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							deviceProperties: req?.deviceInfo,
							properties: {
								mainAmount: amount,
								numberOfPin,
								type,
								resData: resErr,
							},
							transactionType: findPlanId?.categoryId,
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
							reference: resErr?.reference_no
								? resErr?.reference_no
								: getUniquePasscode(10),
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${type} Pin Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for numberOfPin: ${numberOfPin}`,
							code: resErr?.success?.includes("false") ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);

						console.log({ errorAPI: resErr }, "education", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `education-${nameType}`,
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
							reference: resErr?.reference_no,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"education side"
						);
					}
				}
			}

			if (nameType === "sirpdata") {
				try {
					resBuy = await axios.post(
						`https://sirpdata.com/api/educational-pins`,
						{
							ref: item_id,
							quantity: numberOfPin,
							phone: req?.user?.telephone,
							examType: `${type?.toLowerCase()}_pin`,
						},
						{
							headers: {
								Authentication: `Token ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.SIRPDATA_KEY
								}`,
							},
						}
					);
					dataRes = {
						code: resBuy?.data?.code?.toString()?.startsWith("2")
							? 200
							: resBuy?.data?.code?.toString()?.startsWith("4")
							? 300
							: 400,
						reference: resBuy?.data?.description?.ourRef || item_id,
						msg: resBuy?.data?.description?.narration,
					};
					console.log({ education: resBuy?.data }, nameType);

					if (dataRes?.code === 300) {
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							deviceProperties: req?.deviceInfo,
							properties: {
								mainAmount: amount,
								numberOfPin,
								type,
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
							description: `${type} Pin Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for numberOfPin: ${numberOfPin}`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						console.log({ errorAPI: resBuy?.data }, "education", nameType);
						let er = newTransactionFailed?.statusText;
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									path: `education-${nameType}`,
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
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							deviceProperties: req?.deviceInfo,
							properties: {
								mainAmount: amount,
								numberOfPin,
								type,
								resData: resErr,
							},
							transactionType: findPlanId?.categoryId,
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
							description: `${type} Pin Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for numberOfPin: ${numberOfPin}`,
							code: resErr?.success?.includes("false") ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);

						console.log({ errorAPI: resErr }, "education", nameType);
						let er = newTransactionFailed?.statusText || error?.message;
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `education-${nameType}`,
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
							reference: resErr?.description?.ourRef,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"education side"
						);
					}
				}
			}

			if (nameType === "ringo") {
				try {
					resBuy = await axios.post(
						`https://www.api.ringo.ng/api/agent/p2`,
						{
							type,
							request_id: item_id,
							pinNo: numberOfPin,
							serviceCode: "WAB",
							amount: ringoPrice?.product?.price,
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
					dataRes = {
						code:
							resBuy?.data?.status === "200"
								? 200
								: resBuy?.data?.status === "300"
								? 300
								: 400,
						reference:
							resBuy?.data?.TransRef || resBuy?.data?.transRef || item_id,
						msg: resBuy?.data?.message,
					};
					console.log({ education: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "300") {
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							deviceProperties: req?.deviceInfo,
							properties: {
								mainAmount: amount,
								numberOfPin,
								type,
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
							reference: resBuy?.data?.TransRef
								? resBuy?.data?.TransRef
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${type} Pin Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for numberOfPin: ${numberOfPin}`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						console.log({ errorAPI: resBuy?.data }, "education", nameType);
						let er = resBuy?.data?.message;
						return ErrorResponse(res, 400, null, null, null, {
							code: resBuy?.data?.code,
							reference: item_id,
							error: [
								{
									path: `education-${nameType}`,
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
					if (resErr?.code?.toString() !== "400") {
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							deviceProperties: req?.deviceInfo,
							properties: {
								mainAmount: amount,
								numberOfPin,
								type,
								resData: resErr,
							},
							transactionType: findPlanId?.categoryId,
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
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${type} Pin Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for numberOfPin: ${numberOfPin}`,
							code: resErr?.code ? resErr?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);

						console.log({ errorAPI: resErr }, "education", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.code ? resErr?.code : 300,
							reference: item_id,
							error: [
								{
									path: `education-${nameType}`,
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
							reference: resErr?.TransRef,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"education side"
						);
					}
				}
			}

			if (nameType === "uzobest") {
				try {
					resBuy = await axios.post(
						`https://uzobestgsm.ng/api/v1/purchase_pin`,
						{
							exam_id:
								type?.toUpperCase() === "NABTEB"
									? 3
									: type?.toUpperCase() === "NBAIS"
									? 4
									: type?.toUpperCase() === "NECO"
									? 2
									: 1,
							customer_reference: item_id,
							quantity: numberOfPin,
						},
						{
							headers: {
								Authorization: tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.UZOBEST_KEY,
							},
						}
					);
					dataRes = {
						code:
							resBuy?.data?.status?.toLowerCase() === "successful"
								? 200
								: resBuy?.data?.status?.toLowerCase() === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.transaction_id
							? resBuy?.data?.transaction_id
							: item_id,
						msg: resBuy?.data?.response || resBuy?.data?.message,
					};
					console.log({ education: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.status?.toLowerCase() !== "pending") {
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							deviceProperties: req?.deviceInfo,
							properties: {
								mainAmount: amount,
								numberOfPin,
								type,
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
							description: `${type} Pin Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for numberOfPin: ${numberOfPin}`,
							code: resErr?.status?.toLowerCase() === "pending" ? 400 : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);

						console.log({ errorAPI: resErr }, "education", nameType);
						let er = resErr?.response || resErr?.message || error?.message;

						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.status?.toLowerCase() === "pending" ? 400 : 300,
							reference: item_id,
							error: [
								{
									path: `education-${nameType}`,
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
							code: resErr?.status?.toLowerCase() === "pending" ? 400 : 300,
							reference: resErr?.transaction_id
								? resErr?.transaction_id
								: item_id,
							msg: resErr?.response || resErr?.message,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"education side"
						);
					}
				}
			}
		}

		if (req?.userDomain === "live")
			if (!resBuy)
				return ErrorResponse(
					res,
					400,
					"Transaction could not be completed, please try again later",
					`education-${nameType}`
				);

		var debitWallet =
				req?.userDomain === "test" ? wallet?.test_available : wallet?.available,
			actualAmount = factorPrice;

		if (nameType === "ringo") {
			actualAmount = resBuy?.data?.amountCharged;
		}
		if (nameType === "sirpdata") {
			actualAmount = resBuy?.data?.amountCharged;
		}
		if (nameType === "easyaccess") {
			actualAmount = resBuy?.data?.amount;
		}
		if (nameType === "rpi") {
			actualAmount = resBuy?.data?.paid_amount;
		}
		if (nameType === "vtpass") {
			actualAmount = resBuy?.data?.content?.transactions?.total_amount;
		}

		let easyRes, sirpRes;

		if (nameType === "easyaccess") {
			easyRes = [];
			for (let i = 1; i <= numberOfPin; i++) {
				easyRes?.push({
					pin: resBuy?.data?.[`pin${i > 1 ? i : ""}`],
					serial: `pin${i}`,
				});
			}
		}
		if (nameType === "sirpdata") {
			sirpRes = [];
			for (let i = 1; i <= numberOfPin; i++) {
				sirpRes?.push({
					pin: resBuy?.data?.description?.trueResponse?.[
						`pin${i > 1 ? i : ""}`
					],
					serial: `pin${i}`,
				});
			}
		}

		var newTransaction = new TransactionModel({
			item_id,
			user: req?.user?._id,
			provider: nameType,
			type: "education",
			deviceProperties: req?.deviceInfo,
			properties: {
				amount: factorPrice,
				mainAmount: amount,
				numberOfPin,
				type,
				subType,
				jambID,
				resData: resBuy?.data,
				dataRes,
				purchased_code:
					resBuy?.data?.purchased_code ||
					resBuy?.data?.pins ||
					resBuy?.data?.data_pin ||
					null,
				data_pin:
					nameType === "easyaccess"
						? easyRes
						: nameType === "sirpdata"
						? sirpRes
						: resBuy?.data?.Pin ||
						  resBuy?.data?.cards ||
						  resBuy?.data?.tokens ||
						  resBuy?.data?.data_pin ||
						  resBuy?.data?.pins ||
						  resBuy?.data?.purchased_code ||
						  null,
			},
			amount: factorPrice,
			actualAmount,
			reference: dataRes?.reference
				? dataRes?.reference
				: getUniquePasscode(10),
			statusText: dataRes?.msg || "success",
			description: `${type} education pin purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for numberOfPin: ${numberOfPin}`,
			domain: req?.userDomain,
			channel: req?.userAuth,
			prevBalance: Number(debitWallet),
			balance: Number(debitWallet) - Number(factorPrice),
			transactionType: findPlanId?.categoryId,
			code: dataRes?.code || 200,
			apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
			callbackUrl: callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
		});
		newTransaction?.save();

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
			description: `${type} education pin purchase`,
			item_id: wallet_item_id,
			domain: req?.userDomain,
			channel: req?.userAuth,
			deviceProperties: req?.deviceInfo,
			usage: "education",
		});

		await newHistory?.save();
		if (nameType !== "ringo") {
			let settings = await SettingsModel.find(),
				commission = 1;

			if (settings?.length > 0) {
				commission = settings?.[0]?.educationCommission;
				if (req?.user?.privilege === "reseller")
					commission =
						settings?.[0]?.educationResellerCommission ||
						settings?.[0]?.educationCommission;
				if (req?.user?.privilege === "standalone")
					commission =
						settings?.[0]?.educationStandaloneCommission ||
						settings?.[0]?.educationCommission;
			}

			var returnValue = (Number(commission) / 100) * Number(factorPrice);

			try {
				var commission_item_id = await getSerialNo(res, WalletHistory, "WH|C", {
					user: req?.user?._id,
					title: "commission",
					createdAt: {
						$gte: date,
					},
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message, "model");
			}

			var debitComm =
				req?.userDomain === "test"
					? wallet?.test_commission
					: wallet?.commission;

			var newHistory2 = new WalletHistory({
				transaction: newTransaction?._id,
				user: req?.user?._id,
				prevBalance: Number(debitComm),
				balance: Number(debitComm) + Number(returnValue),
				usage: "education",
				title: "commission",
				type: "credit",
				description: "education purchase",
				amount: returnValue,
				item_id: commission_item_id,
				domain: req?.userDomain,
				deviceProperties: req?.deviceInfo,
				channel: req?.userAuth,
			});

			await newHistory2?.save();
			let update =
				req?.userDomain === "test"
					? {
							test_commission:
								Number(wallet?.test_commission) + Number(returnValue),
					  }
					: {
							commission: Number(wallet?.commission) + Number(returnValue),
					  };
			await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);
		}

		if (nameType === "inhouse")
			for (let j = 0; j < newData.length; j++) {
				await EducationPinModel?.findByIdAndUpdate(
					newData?.[j]?._id,
					{ isBought: true, boughtBy: req?.user?._id },
					{ new: true }
				);
			}

		await referralSystem(req, res, usecase, factorPrice, newTransaction?.type);

		res.json({
			msg: `${type} education purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for numberOfPin: ${numberOfPin} ${
				newTransaction?.code?.toString() === "200"
					? "was successful"
					: "pending"
			}`,
			data:
				req?.userAuth === "api"
					? {
							...dataRes,
							data_pin:
								newTransaction?.properties?.data_pin ||
								newTransaction?.properties?.purchased_code,
							reference: item_id,
							description: newTransaction?.description,
							type: newTransaction?.type,
							message: newTransaction?.statusText,
					  }
					: { ...newTransaction?._doc, user: req?.user },
		});
	} catch (error) {
		if (newHistory) {
			await WalletHistory.findByIdAndDelete(newHistory?._id);
			let update =
				req?.userDomain === "test"
					? {
							test_available:
								Number(wallet?.test_available) + Number(factorPrice),
							test_commission:
								Number(wallet?.test_commission) - Number(returnValue),
					  }
					: {
							available: Number(wallet?.available) - Number(factorPrice),
							commission: Number(wallet?.commission) + Number(returnValue),
					  };
			await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);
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

export const validateEducationID = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { type, subType, jambID } = req?.body;

		if (type?.toUpperCase() === "JAMB") {
			let subTypeArr = ["utme", "de"];
			if (!subTypeArr?.includes(subType?.toLowerCase()))
				return ErrorResponse(res, 400, "", "", [
					{
						msg: "Sub type invalid",
						param: "subType",
						suggestions: subTypeArr,
					},
				]);

			if (!jambID) return ErrorResponse(res, 400, "Jamb ID required", "jambID");
		}

		let productCheck = await ProductModel.findOne({ name: "education" });

		let findType = await EducationPlanModel.findOne({
			type: type?.toUpperCase(),
		});

		if (!findType)
			return ErrorResponse(
				res,
				400,
				"Plan not found, kindly double check",
				"type"
			);

		var findPlanId = await CategoryModel.findOne({
			product: productCheck?._id,
			_id: findType?.category,
		}).populate("biller");

		if (!findPlanId)
			return ErrorResponse(
				res,
				400,
				"Plan Id not found, kindly double check",
				"planId"
			);

			if (req?.user?.privilege !== "superadmin")
				if (findPlanId?.enabler !== "enable")
					return ErrorResponse(
						res,
						400,
						"Service is not available at the moment, kindly check back later",
						"type"
					);

		let nameType = "",
			resBuy;

		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("vtpass")) {
			nameType = "vtpass";
		}

		if (!nameType)
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Service is not available at the moment, kindly check back later",
					param: "biller",
					details: "No biller available for this service",
				},
			]);

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});

		if (req?.userDomain === "live") {
			if (nameType === "vtpass") {
				let variation_code, serviceID;
				try {
					serviceID = "jamb";
					if (findPlanId?.categoryId?.toLowerCase()?.includes("jamb")) {
						serviceID = "jamb";
					}
					if (findPlanId?.categoryId?.toLowerCase()?.includes("waec")) {
						serviceID = "waec";
					}
					if (
						findPlanId?.categoryId?.toLowerCase()?.includes("waec_registration")
					) {
						serviceID = "waec-registration";
					}

					let url =
						process.env?.MY_ENV === "production"
							? `https://vtpass.com/api/service-variations?serviceID=${serviceID}`
							: `https://sandbox.vtpass.com/api/service-variations?serviceID=${serviceID}`;

					let resp = await axios.get(url, {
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
					});

					var data = resp?.data?.content?.varations
						? resp?.data?.content?.varations
						: resp?.data;
					let findIt = data?.find(item =>
						item?.variation_code?.includes(
							type?.toUpperCase() !== "JAMB" ? serviceID : subType
						)
					);

					variation_code = findIt?.variation_code;

					console.log({ education: resp?.data }, nameType);
					if (resp?.data?.content?.error) {
						console.log({ errorAPI: resp?.data }, "education", nameType);
						let er = resp?.data?.content?.error;
						return ErrorResponse(res, 400, null, null, null, {
							error: [
								{
									param: `education-${nameType}`,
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
					console.log({ errorAPI: resErr }, "education", nameType);
					let er = resErr?.message ? resErr?.message : error?.message;
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code ? resErr?.code : 300,
						error: [
							{
								param: `education-${nameType}`,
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

				try {
					resBuy = await axios.post(
						process.env?.MY_ENV === "production"
							? `https://vtpass.com/api/merchant-verify`
							: `https://sandbox.vtpass.com/api/merchant-verify`,
						{
							serviceID,
							variation_code,
							billersCode: jambID,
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
					console.log({ education: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error.response?.data;

					console.log({ errorAPI: resErr }, "education", nameType);
					let er = resErr?.message ? resErr?.message : error?.message;
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code ? resErr?.code : 300,
						reference: item_id,
						error: [
							{
								param: `education-${nameType}`,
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

		res.json({ msg: `${type} validation successful`, data: resBuy?.data });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const createEducationPin = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { pin, type } = req.body;

		let checkId = isValidObjectId(type);
		if (!checkId) return ErrorResponse(res, 400, "Education Plan not found");

		let findThisIn = await EducationPlanModel.findOne({
			_id: type,
		});

		if (!findThisIn) return ErrorResponse(res, 400, "Education Plan not found");

		let findInPlan = await EducationPinModel.findOne({ pin, type });

		if (findInPlan)
			return ErrorResponse(
				res,
				400,
				"Education Plan with same pin and type exist",
				["pin", "type"]
			);

		let newEducation = new EducationPinModel({
			pin,
			type,
		});

		await newEducation?.save();

		let newSend = await EducationPinModel.findById(newEducation?._id).populate(
			"type",
			"_id type"
		);

		res.json({
			msg: "Education pin successfully created",
			data: newSend,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteEducationPin = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params;

		let checkId = isValidObjectId(id);
		if (!checkId) return ErrorResponse(res, 400, "Education Pin not found");

		let findThisIn = await EducationPinModel.findOne({
			_id: id,
		});

		if (!findThisIn) return ErrorResponse(res, 400, "Education Pin not found");

		await EducationPinModel.findByIdAndDelete(findThisIn?._id, { new: true });

		res.json({
			msg: "Education Pin successfully deleted",
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};
