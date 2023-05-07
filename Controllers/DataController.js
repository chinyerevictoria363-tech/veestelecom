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
import ReferralModel from "../Models/ReferralModel.js";
import UseCaseModel from "../Models/UseCaseModel.js";

export const getNormalDataBundles = async (req, res) => {
	try {
		let find = {};
		if (!req?.url?.includes("/direct-bundles")) find = { available: true };
		let data = await DataBundleModel?.find(find)
				.populate(
					req?.user?.isAdmin ? `category biller` : `category`,
					"name categoryId billerId"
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
									select: "name",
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
					price: data?.[d]?.resellerPrice
						? data?.[d]?.resellerPrice
						: data?.[d]?.price,
					validity: data?.[d]?.validity,
					allowance: data?.[d]?.allowance,
					name: data?.[d]?.category?.categoryId,
				};
				returnedData?.push(datum);
			} else {
				returnedData?.push(data?.[d]);
			}
		}

		let { category, planId } = req?.query;
		if (category)
			returnedData = returnedData?.filter(item => {
				let cat = item?.category?.categoryId
					? item?.category?.categoryId
					: item?.name;
				return cat === category;
			});
		if (planId)
			returnedData = returnedData?.find(item => item?.planId === planId);
		res.json({ msg: "Data retrieved successfully", data: returnedData });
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
			topuserPrice,
			networkId,
			planId,
			biller,
			category,
			validity,
			allowance,
			provider_price,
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
		if (resellerPrice)
			if (Number(resellerPrice) <= 0)
				errArr.push({
					msg: "Invalid resellers' price, kindly double check",
					param: "resellerPrice",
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
		if (findBiller?.billerId?.toLowerCase()?.includes("husmo")) {
			nameType = "husmo";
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

		if (!nameType)
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Service is not available at the moment, kindly check back later",
					param: "biller",
					details: "No biller available for this service",
				},
			]);

		try {
			var resp = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/biller/${nameType}`,
					{
						headers: {
							Authorization: req.header("Authorization"),
							InApp: req?.header("Authorization"),
						},
					}
				),
				data = resp?.data?.data?.data
					? resp?.data?.data?.data
					: resp?.data?.data
					? resp?.data?.data
					: resp?.data;
			let mainFind = ["chosen", "rpi", "husmo"]?.includes(nameType)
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
				msg: error.message,
			});
		}

		let checkDPlan = await DataBundleModel.findOne({
			category,
			network: findData?.network,
			allowance: allowance?.toUpperCase(),
			validity: validity?.toUpperCase(),
		});
		if (checkDPlan)
			errArr?.push({
				msg: "Data plan exist for the requested category, validity and allowance",
				param: "planId",
			});

		let checkDP = await DataPriceModel.findOne({
			biller,
			providerNetworkId: networkId,
			providerPlanId: planId,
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
			topuserPrice,
			biller,
			provider_price,
		});

		await newDataPrice?.save();

		let newData = new DataBundleModel({
			planId: newPlanId,
			providerPlanId: findData?.planId,
			providerNetworkId: findData?.networkId,
			network: findData?.network?.toUpperCase(),
			price,
			resellerPrice,
			topuserPrice,
			category,
			biller,
			available: biller === findCategory?.biller?.toString() ? true : false,
			allowance: allowance?.toUpperCase(),
			validity: validity?.toUpperCase(),
			billerList: [{ biller, price: newDataPrice?._id }],
			provider_price,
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

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `created data plan ${allowance ? allowance : ""} ${
				validity ? validity : ""
			} ${findCategory?.name} by ${findBiller?.name} `,
			domain: req?.userDomain,
			reference: newData?._id,
			IdPath: "DataBundle",
			data: newData,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Data plan ${allowance ? allowance : ""} ${
				validity ? validity : ""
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
			message: `updated plan ${sendIt?.allowance ? sendIt?.allowance : ""} ${
				sendIt?.validity ? sendIt?.validity : ""
			} ${sendIt?.category?.name} by ${sendIt?.biller?.name} entries`,
			domain: req?.userDomain,
			reference: sendIt?._id,
			IdPath: "DataBundle",
			data: findId,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Data plan ${sendIt?.allowance ? sendIt?.allowance : ""} ${
				sendIt?.validity ? sendIt?.validity : ""
			} ${sendIt?.category?.name} by ${
				sendIt?.biller?.name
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

export const editDataBundlePrice = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { price, topuserPrice, resellerPrice, provider_price } = req?.body,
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
		if (resellerPrice)
			if (Number(resellerPrice) <= 0)
				errArr.push({
					msg: "Invalid resellers' price, kindly double check",
					param: "resellerPrice",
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
					price: price ? price : dataPlan?.price,
					resellerPrice: resellerPrice
						? resellerPrice
						: dataPlan?.resellerPrice,
					topuserPrice: topuserPrice ? topuserPrice : dataPlan?.topuserPrice,
					provider_price: provider_price
						? provider_price
						: dataPlan?.provider_price,
				},
				{ new: true }
			);
		}

		await DataPriceModel.findByIdAndUpdate(
			id,
			{
				price: price ? price : findId?.price,
				resellerPrice: resellerPrice ? resellerPrice : findId?.resellerPrice,
				topuserPrice: topuserPrice ? topuserPrice : findId?.topuserPrice,
				provider_price: provider_price
					? provider_price
					: findId?.provider_price,
			},
			{ new: true }
		);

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
		var userInit = await model.find(deepRoot ? deepRoot : {});
		let maxSerial =
			userInit.length > 0
				? userInit.map(
						item =>
							category === item?.[`${param}`].substring(0, category.length) &&
							Number(
								item?.[`${param}`].slice(
									category.length + 1,
									item?.[`${param}`]?.lastIndexOf("|")
								)
							)
				  )
				: [];
		let initSerial =
			maxSerial.length === 0 ? 0 : Math.max(...maxSerial.map(item => item));
		let finalSerial = initSerial + 1;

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
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getSerialNo = async (res, model, category, deepRoot) => {
	try {
		var userInit = await model.find(deepRoot ? deepRoot : {});
		let maxSerial =
			userInit.length > 0
				? userInit.map(
						item =>
							category === item?.item_id?.substring(0, category?.length) &&
							Number(
								item?.item_id.slice(
									category?.length + 1,
									item?.item_id?.lastIndexOf("|")
								)
							)
				  )
				: [];
		let initSerial =
			maxSerial.length === 0 ? 0 : Math.max(...maxSerial.map(item => item));
		let finalSerial = initSerial + 1;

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
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

const randomInteger = (min, max) => {
	return Math.floor(Math.random() * (max - min)) + min;
};

export const buyDataBundle = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();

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
		let { phone, planId, network, pin } = req?.body;

		var findPlanId = await DataBundleModel.findOne({
			planId: planId?.toString(),
			network: network?.toUpperCase(),
		}).populate("category biller");

		if (!findPlanId)
			return ErrorResponse(
				res,
				400,
				"Plan Id not found, kindly double check",
				"planId"
			);

		if (!findPlanId?.available)
			return ErrorResponse(
				res,
				400,
				"Plan Id not available at the moment, kindly check back later",
				"planId"
			);

		console.log({ findPlanId });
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
		console.log({ checkAvailability });

		if (checkAvailability?.enabler !== "enable")
			return ErrorResponse(
				res,
				400,
				"Service is not available at the moment, kindly check back later",
				"category"
			);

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
			req?.user?.privilege === "reseller" &&
			Number(findPlanId?.resellerPrice) > 0
		)
			factorPrice = Number(findPlanId?.resellerPrice);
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

		try {
			var item_id = await getSerialNo(res, TransactionModel, "TN|D", {
				user: req?.user?._id,
				type: "data",
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let nameType = "",
			resBuy,
			dataRes;

		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("honourworld")) {
			nameType = "honourworld";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("husmo")) {
			nameType = "husmo";
		}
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

		if (req?.userDomain === "test") {
			if (Number(factorPrice) >= Number(wallet?.test_available))
				return ErrorResponse(res, 400, "Insuffient wallet fund", "wallet");
		}

		if (req?.userDomain === "live") {
			if (Number(factorPrice) >= Number(wallet?.available))
				return ErrorResponse(res, 400, "Insuffient wallet fund", "wallet");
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
					msg: error.message,
				});
			}

			if (Number(data?.user?.wallet_balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api" ? "" : "Insuffient fund on husmo account",
					},
				]);
		}

		if (nameType === "honourworld") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "honourworld", $options: "i" },
			});
			try {
				var resp = await axios.get(
					"https://api.honourworld.com/api/v1/fetch/balance",
					{
						headers: {
							Authorization: `Bearer ${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.HONOURWORLD_API_KEY
							}`,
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
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insuffient fund on honourworld account",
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
								tokenBiller?.apiKey
									? tokenBiller?.thirdApiKey
									: process.env.VTPASS_PUBLIC_KEY
							}`,
						},
					}),
					data = resp?.data?.contents;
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
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insuffient fund on vtpass account",
					},
				]);
		}

		let update1 =
			req?.userDomain === "test"
				? {
						test_available:
							Number(wallet?.test_available) - Number(factorPrice),
				  }
				: {
						available: Number(wallet?.available) - Number(factorPrice),
				  };
		await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1, {
			new: true,
		});

		if (req?.userDomain === "live") {
			if (nameType === "ogdams") {
				try {
					resBuy = await axios.post(
						`https://simhosting.ogdams.ng/api/v1/vend/data`,
						{
							phoneNumber: phone?.split(" ")?.join(""),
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
					let resErr = error.response?.data;
					var newTransactionFailed = new TransactionModel({
						item_id,
						transactionType: findPlanId?.category?.categoryId,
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
					});
					newTransactionFailed?.save();

					let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

					let update1 =
						req?.userDomain === "test"
							? {
									test_available:
										Number(wallet2?.test_available) + Number(factorPrice),
							  }
							: {
									available: Number(wallet2?.available) + Number(factorPrice),
							  };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					console.log({ errorAPI: resErr }, "data", nameType);
					let er = resErr?.data?.msg ? resErr?.data?.msg : error?.message;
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

			if (["chosen", "rpi", "husmo"]?.includes(nameType)) {
				try {
					resBuy = await axios.post(
						nameType === "chosen"
							? `https://thechosendata.com/api/data/`
							: nameType === "husmo"
							? `https://husmodataapi.com/api/data/`
							: `https://www.rpidatang.com/api/data/`,
						{
							mobile_number: phone?.split(" ")?.join(""),
							network:
								nameType === "husmo"
									? findPlanId?.providerNetworkId
									: findPlanId?.category?.categoryId?.includes("_")
									? findPlanId?.category?.categoryId?.slice(
											0,
											findPlanId?.category?.categoryId?.indexOf("_")
									  )
									: findPlanId?.category?.categoryId,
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
						let message = resBuy?.data?.api_response?.split(".");
						dataRes = {
							code:
								resBuy?.data?.Status?.toLowerCase() === "successful"
									? 200
									: resBuy?.data?.Status?.toLowerCase() === "pending"
									? 400
									: 300,
							reference: resBuy?.data?.ident,
							message: `${message[0]}`,
						};

						if (resBuy?.data?.Status?.toLowerCase() === "failed") {
							var newTransactionFailed = new TransactionModel({
								item_id,
								provider: nameType,
								user: req?.user?._id,
								type: "data",
								transactionType: findPlanId?.category?.categoryId,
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
								} Data purchase of NGN ${factorPrice} for ${phone
									?.split(" ")
									?.join("")} | ${findPlanId?.validity} | ${
									findPlanId?.allowance
								}`,
								code: dataRes?.code,
							});
							newTransactionFailed?.save();
							let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

							let update1 =
								req?.userDomain === "test"
									? {
											test_available:
												Number(wallet2?.test_available) + Number(factorPrice),
									  }
									: {
											available:
												Number(wallet2?.available) + Number(factorPrice),
									  };
							await WalletModel.findOneAndUpdate(
								{ user: req?.user?._id },
								update1
							);
							console.log({ errorAPI: resBuy?.data }, "data", nameType);
							let er = resBuy?.data?.api_response;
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
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error.response?.data;
					if (["rpi", "husmo"]?.includes(nameType)) {
						let message = resErr?.api_response?.split(".");
						dataRes = {
							code:
								resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
							reference: resErr?.data?.ident,
							message: `${message[0]}`,
						};
					}
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "data",
						transactionType: findPlanId?.category?.categoryId,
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
						description: `${
							findPlanId?.network
						} Data purchase of NGN ${factorPrice} for ${phone
							?.split(" ")
							?.join("")} | ${findPlanId?.validity} | ${findPlanId?.allowance}`,
					});
					newTransactionFailed?.save();
					let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

					let update1 =
						req?.userDomain === "test"
							? {
									test_available:
										Number(wallet2?.test_available) + Number(factorPrice),
							  }
							: {
									available: Number(wallet2?.available) + Number(factorPrice),
							  };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					console.log({ errorAPI: resErr }, "data", nameType);
					let er = Array.isArray(resErr?.error)
						? resErr?.error?.[0]
						: resErr?.error
						? resErr?.error
						: error?.message
						? error?.message
						: error;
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

			if (nameType === "ringo") {
				try {
					resBuy = await axios.post(
						`https://www.api.ringo.ng/api/agent/p2`,
						{
							msisdn: phone?.split(" ")?.join(""),
							product_id: findPlanId?.providerPlanId,
							serviceCode: "ADA",
							request_id: item_id,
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
						reference: resBuy?.data?.TransRef
							? resBuy?.data?.TransRef
							: item_id,
						msg: resBuy?.data?.message,
					};
					console.log({ data: resBuy?.data }, nameType);

					if (resBuy?.data?.status !== "200") {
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
							description: `${
								findPlanId?.network
							} Data purchase of NGN ${factorPrice} for ${phone
								?.split(" ")
								?.join("")} | ${findPlanId?.validity} | ${
								findPlanId?.allowance
							}`,
							code: dataRes?.code ? dataRes?.code : 300,
						});
						newTransactionFailed?.save();
						let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

						let update1 =
							req?.userDomain === "test"
								? {
										test_available:
											Number(wallet2?.test_available) + Number(factorPrice),
								  }
								: {
										available: Number(wallet2?.available) + Number(factorPrice),
								  };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = resBuy?.data?.message;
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
					let resErr = error.response?.data;
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						code: resErr?.code ? resErr?.code : 300,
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
						reference: resErr?.reference
							? resErr?.reference
							: getUniquePasscode(10),
						statusText: resErr?.message ? resErr?.message : "failed",
						description: `${
							findPlanId?.network
						} Data purchase of NGN ${factorPrice} for ${phone
							?.split(" ")
							?.join("")} | ${findPlanId?.validity} | ${findPlanId?.allowance}`,
					});
					newTransactionFailed?.save();
					let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

					let update1 =
						req?.userDomain === "test"
							? {
									test_available:
										Number(wallet2?.test_available) + Number(factorPrice),
							  }
							: {
									available: Number(wallet2?.available) + Number(factorPrice),
							  };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					console.log({ errorAPI: resErr }, "data", nameType);
					let er = resErr?.message ? resErr?.message : error?.message;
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

			if (nameType === "vtpass") {
				try {
					resBuy = await axios.post(
						process.env?.MY_ENV === "production"
							? `https://vtpass.com/api/pay`
							: `https://sandbox.vtpass.com/api/pay`,
						{
							phone: phone?.split(" ")?.join(""),
							billersCode: phone?.split(" ")?.join(""),
							serviceID: `${
								network?.toLowerCase() === "9mobile" ? "etisalat" : network
							}-data`,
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

					if (resBuy?.data?.content?.transactions?.status !== "delivered") {
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "data",
							transactionType: findPlanId?.category?.categoryId,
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
								?.split(" ")
								?.join("")}`,
							code: dataRes?.code ? dataRes?.code : 300,
						});
						newTransactionFailed?.save();

						let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? {
										test_available:
											Number(wallet2?.test_available) + Number(factorPrice),
								  }
								: {
										available: Number(wallet2?.available) + Number(factorPrice),
								  };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						console.log({ errorAPI: resBuy?.data }, "data", nameType);
						let er = dataRes?.msg;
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
					let resErr = error.response?.data;
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "data",
						transactionType: findPlanId?.category?.categoryId,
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
					});
					newTransactionFailed?.save();

					let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update1 =
						req?.userDomain === "test"
							? {
									test_available:
										Number(wallet2?.test_available) + Number(factorPrice),
							  }
							: {
									available: Number(wallet2?.available) + Number(factorPrice),
							  };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					console.log({ errorAPI: resErr }, "data", nameType);
					let er = resErr?.message ? resErr?.message : error?.message;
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
							phone: phone?.split(" ")?.join(""),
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
					let resErr = error.response?.data;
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
						} Data purchase of NGN ${factorPrice} for ${phone
							?.split(" ")
							?.join("")} | ${findPlanId?.validity} | ${findPlanId?.allowance}`,
						code: resErr?.data?.current_status === "pending" ? 400 : 300,
					});
					newTransactionFailed?.save();
					let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

					let update1 =
						req?.userDomain === "test"
							? {
									test_available:
										Number(wallet2?.test_available) + Number(factorPrice),
							  }
							: {
									available: Number(wallet2?.available) + Number(factorPrice),
							  };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					console.log({ errorAPI: resErr }, "data", nameType);
					let er = resErr?.msg ? resErr?.msg : error?.message;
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
					dataRes = {
						code:
							resBuy?.data?.status?.toLowerCase() === "successful"
								? 200
								: resBuy?.data?.status?.toLowerCase() === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.transaction_id,
						msg: resBuy?.data?.message,
					};
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error.response?.data;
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
								msg: resErr?.message,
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
						statusText: resErr?.message ? resErr?.message : "failed",
						description: `${
							findPlanId?.network
						} Data purchase of NGN ${factorPrice} for ${phone
							?.split(" ")
							?.join("")} | ${findPlanId?.validity} | ${findPlanId?.allowance}`,
						code: resErr?.status?.toLowerCase() === "pending" ? 400 : 300,
					});
					newTransactionFailed?.save();
					let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

					let update1 =
						req?.userDomain === "test"
							? {
									test_available:
										Number(wallet2?.test_available) + Number(factorPrice),
							  }
							: {
									available: Number(wallet2?.available) + Number(factorPrice),
							  };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					console.log({ errorAPI: resErr }, "data", nameType);
					let er = resErr?.message ? resErr?.message : error?.message;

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

			if (nameType === "honourworld") {
				try {
					resBuy = await axios.post(
						`https://api.honourworld.com/api/v1/purchase/data`,
						{
							phone: phone?.split(" ")?.join(""),
							network: checkWord2
								? `${network}_${findThis?.allowance?.slice(
										findThis?.allowance?.indexOf("[") + 1,
										findThis?.allowance?.lastIndexOf("]")
								  )}`
								: network,
							planId,
						},
						{
							headers: {
								Authorization: `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.HONOURWORLD_API_KEY
								}`,
							},
						}
					);
					console.log(
						{
							data: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
						},
						nameType
					);
					dataRes = {
						code:
							resBuy?.data?.status?.toString() === "200"
								? 200
								: resBuy?.data?.status?.toString() === "300"
								? 300
								: 400,
						reference: resBuy?.data?.reference
							? resBuy?.data?.reference
							: item_id,
						msg: resBuy?.data?.message,
					};

					if (resBuy?.data?.code?.toString() !== "200") {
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
							description: `${
								findPlanId?.network
							} Data purchase of NGN ${factorPrice} for ${phone
								?.split(" ")
								?.join("")} | ${findPlanId?.validity} | ${
								findPlanId?.allowance
							}`,
							code: dataRes?.code ? dataRes?.code : 300,
						});
						let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update1 =
							req?.userDomain === "test"
								? {
										test_available:
											Number(wallet2?.test_available) + Number(amount),
								  }
								: {
										available: Number(wallet2?.available) + Number(amount),
								  };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						newTransactionFailed?.save();
						console.log({ errorAPI: resBuy?.data }, "data");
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
					let resErr = error.response?.data;
					var newTransactionFailed = new TransactionModel({
						transactionType: findPlanId?.category?.categoryId,
						provider: nameType,
						item_id,
						user: req?.user?._id,
						deviceProperties: req?.deviceInfo,
						type: "data",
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
						},
						status: false,
						code: resErr?.code ? resErr?.code : 300,
						reference: resErr?.reference
							? resErr?.reference
							: getUniquePasscode(10),
						statusText: resErr?.message ? resErr?.message : "failed",
						description: `${
							findPlanId?.network
						} Data purchase of NGN ${factorPrice} for ${phone
							?.split(" ")
							?.join("")} | ${findPlanId?.validity} | ${findPlanId?.allowance}`,
						amount,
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
					});
					newTransactionFailed?.save();
					let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update1 =
						req?.userDomain === "test"
							? {
									test_available:
										Number(wallet2?.test_available) + Number(amount),
							  }
							: {
									available: Number(wallet2?.available) + Number(amount),
							  };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					console.log({ errorAPI: resErr, message: error?.message }, "data");
					let er = resErr?.message ? resErr?.message : error?.message;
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

		if (req?.userDomain === "live")
			if (!resBuy)
				return ErrorResponse(
					res,
					400,
					"Transaction could not be completed, please try again later",
					`data-${nameType}`
				);

		var debitWallet =
				req?.userDomain === "test" ? wallet?.test_available : wallet?.available,
			actualAmount = factorPrice;

		if (nameType === "ringo") {
			actualAmount = resBuy?.data?.amountCharged;
		}
		if (nameType === "rpi") {
			actualAmount = resBuy?.data?.paid_amount;
		}
		if (nameType === "vtpass") {
			actualAmount = resBuy?.data?.content?.transactions?.total_amount;
		}

		var newTransaction = new TransactionModel({
			item_id,
			user: req?.user?._id,
			provider: nameType,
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
				resData: resBuy?.data,
				dataRes,
			},
			amount: factorPrice,
			actualAmount,
			reference: dataRes?.reference
				? dataRes?.reference
				: getUniquePasscode(10),
			statusText: dataRes?.msg ? dataRes?.msg : "success",
			description: `${
				findPlanId?.network
			} Data purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for ${phone?.split(" ")?.join("")} | ${findPlanId?.validity} | ${
				findPlanId?.allowance
			}`,
			domain: req?.userDomain,
			channel: req?.userAuth,
			prevBalance: Number(debitWallet),
			balance: Number(debitWallet) - Number(factorPrice),
			transactionType: findPlanId?.category?.categoryId,
			profit: Number(factorPrice) - Number(findPlanId?.provider_price),
		});
		newTransaction?.save();

		try {
			var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
				user: req?.user?._id,
				title: "wallet",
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
			description: `${findPlanId?.network} ${findPlanId?.allowance} Data purchase`,
			item_id: wallet_item_id,
			domain: req?.userDomain,
			channel: req?.userAuth,
			deviceProperties: req?.deviceInfo,
			usage: "data",
		});

		await newHistory?.save();

		let referral = await ReferralModel.findOne({ user: req?.user?._id });
if (referral){
	console.log("h2 one");
			if (usecase?.[0]?.referralBonus === "enable") {
				let walletUser = await WalletModel.findOne({
					user: referral?.referee,
				});
console.log("hi 2");
				var returnValue2 =
					(Number(usecase?.[0]?.referralCommission) / 100) *
					Number(factorPrice);

				if (walletUser) {
					try {
						var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|R", {
							user: walletUser?.user,
							title: "referral",
						});
					} catch (error) {
						console.log({ error: error.message });
						return ErrorResponse(res, 400, error.message);
					}

					var newWallet = new WalletHistory({
						user: walletUser?.user,
						prevBalance:
							req?.userDomain === "test"
								? Number(walletUser?.test_referral)
								: Number(walletUser?.referral),
						balance:
							req?.userDomain === "test"
								? Number(walletUser?.test_referral)
								: Number(walletUser?.referral) + Number(returnValue2),
						type: "credit",
						description: `Data referral bonus for user ${req?.user?.lastName} ${req?.user?.firstName}`,
						item_id: wallet_item_id,
						amount: Number(returnValue2),
						domain: "live",
						channel: "auth",
						data: req?.body,
						status: true,
						statusText: "funded",
						title: "referral",
					});
					await newWallet?.save();

					let update =
						req?.userDomain === "test"
							? {
									test_referral:
										Number(walletUser?.test_referral) + Number(returnValue2),
							  }
							: {
									referral: Number(walletUser?.referral) + Number(returnValue2),
							  };
					await WalletModel.findOneAndUpdate(
						{ user: walletUser?.user },
						update
					);
				}
			}}
		

		res.json({
			msg: `${findPlanId?.network} Data purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for ${phone?.split(" ")?.join("")} | ${findPlanId?.validity} | ${
				findPlanId?.allowance
			} successful`,
			data:
				req?.userAuth === "api"
					? {
							...dataRes,
							reference: item_id,
							msg: newTransaction?.description,
							message: newTransaction?.statusText,
							type: newTransaction?.type,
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
					  }
					: {
							available: Number(wallet?.available) - Number(factorPrice),
					  };
			await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);
		}
		if (newTransaction)
			await TransactionModel.findByIdAndDelete(newTransaction?._id);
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
			topuserPrice,
			networkId,
			planId,
			biller,
			dataplan,
			provider_price,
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
		if (resellerPrice)
			if (Number(resellerPrice) <= 0)
				errArr.push({
					msg: "Invalid resellers' price, kindly double check",
					param: "resellerPrice",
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

		if (!nameType)
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Service is not available at the moment, kindly check back later",
					param: "biller",
					details: "No biller available for this service",
				},
			]);

		try {
			var resp = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/biller/${nameType}`,
					{
						headers: {
							Authorization: req.header("Authorization"),
							InApp: req?.header("Authorization"),
						},
					}
				),
				data = resp?.data?.data?.data
					? resp?.data?.data?.data
					: resp?.data?.data
					? resp?.data?.data
					: resp?.data;
			let mainFind =
				nameType === "chosen" || nameType === "rpi" ? data?.all : data;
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
				msg: error.message,
			});
		}

		let checkDP = await DataPriceModel.findOne({
			biller,
			providerNetworkId: networkId,
			providerPlanId: planId,
		});
		if (checkDP)
			errArr?.push({
				msg: "Data plan exist for the requested biller",
				param: "planId",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let newDataPrice = new DataPriceModel({
			providerPlanId: findData?.planId,
			providerNetworkId: findData?.networkId,
			price,
			resellerPrice,
			topuserPrice,
			biller,
			dataplan,
			provider_price,
		});

		await newDataPrice?.save();

		let findCategory = await CategoryModel.findById(findPlan?.category);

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
						providerPlanId: findData?.planId,
						providerNetworkId: findData?.networkId,
						provider_price,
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
			message: `created data price ${findPlan?.allowance} | ${findPlan?.validity} ${findCategory?.name} by ${findBiller?.name}`,
			domain: req?.userDomain,
			reference: newDataPrice?._id,
			IdPath: "DataPrice",
			data: newDataPrice,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Data price ${findPlan?.allowance} | ${findPlan?.validity} ${findCategory?.name} by ${findBiller?.name} created successfully`,
			data: sendIt,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};
