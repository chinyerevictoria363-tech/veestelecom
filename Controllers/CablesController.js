import axios from "axios";
import { validationResult } from "express-validator";
import { isValidObjectId } from "../Middlewares/Auth.js";
import {
	ErrorResponse,
	getUniquePasscode,
	numberWithCommas,
} from "../Middlewares/ClassExports.cjs";
import BillerModel from "../Models/BillerModel.js";
import CablesModel from "../Models/CablesModel.js";
import CategoryModel from "../Models/CategoryModel.js";
import ContentModel from "../Models/ContentModel.js";
import SettingsModel from "../Models/SettingsModel.js";
import TransactionModel from "../Models/TransactionModel.js";
import UseCaseModel from "../Models/UseCaseModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import WalletModel from "../Models/WalletModel.js";
import { getSerialNo } from "./DataController.js";
import { dataValidationControl } from "./UserController.js";
import bcrypt from "bcryptjs";
import ReferralModel from "../Models/ReferralModel.js";
import { client } from "../Server.js";
import moment from "moment";
import PendingTransactionModel from "../Models/PendingTransactionModel.js";
import { DeleteData } from "./AirtimeController.js";
import BlacklistModel from "../Models/BlacklistModel.js";
import EnvAlt from "../Models/EnvAlt.js";

let currentUsers = [];

export const validateCablesIUC = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { smartCardNo, type } = req?.body;

		let typeArr = ["STARTIMES", "DSTV", "GOTV"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 404, "", "", [
				{
					msg: "Invalid cables type",
					param: "type",
					suggestions: typeArr,
				},
			]);

		let nameType = "vtpass",
			resBuy;

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});

		if (nameType === "vtpass") {
			try {
				resBuy = await axios.post(
					process.env?.MY_ENV === "production"
						? `https://vtpass.com/api/merchant-verify`
						: `https://sandbox.vtpass.com/api/merchant-verify`,
					{
						serviceID: type?.toLowerCase(),
						billersCode: smartCardNo,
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
				console.log({ cables: resBuy?.data }, nameType);
				if (resBuy?.data?.content?.error) {
					console.log({ errorAPI: resBuy?.data }, "cables", nameType);
					let er = resBuy?.data?.content?.error;
					return ErrorResponse(res, 400, null, null, null, {
						error: [
							{
								param: `cables-${nameType}`,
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
				console.log({ errorAPI: resErr }, "cables", nameType);
				let er = resErr?.message ? resErr?.message : error?.message;
				return ErrorResponse(res, 400, null, null, null, {
					code: resErr?.code ? resErr?.code : 300,
					error: [
						{
							param: `cables-${nameType}`,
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

		res.json({
			msg: `${type} cables validation successful`,
			data: resBuy?.data,
		});
	} catch (error) {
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

export const getCablesPlan = async (req, res) => {
	try {
		let returnData = {},
			{ type } = req?.query;

		if (!type || type?.toLowerCase() === "dstv") {
			let checkDSTV = await CategoryModel.findOne({
				categoryId: { $regex: "dstv", $options: "i" },
			}).populate("biller");

			if (checkDSTV?.biller?.billerId?.toLowerCase()?.includes("ringo")) {
				let tokenBiller = await BillerModel.findOne({
					billerId: { $regex: "ringo", $options: "i" },
				});
				try {
					var resp = await axios.post(
						"https://www.api.ringo.ng/api/agent/p2",
						{
							serviceCode: "V-TV",
							type: "DSTV",
							smartCardNo: "10441003943",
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
					let data = resp?.data?.product ? resp?.data?.product : resp?.data;

					returnData = { ...returnData, dstv: data };
				} catch (error) {
					console.log(error.message);
				}
				try {
					var resp2 = await axios.post(
						"https://www.api.ringo.ng/api/dstv/addon",
						{
							code: "PRWE36",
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
					let data = resp2?.data?.product ? resp2?.data?.product : resp2?.data;

					returnData = { ...returnData, dstvaddon: data };
				} catch (error) {
					console.log(error.message);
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
					"sirpdata",
					"fordlink",
				]?.includes(checkDSTV?.biller?.billerId?.toLowerCase())
			) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${
								req?.headers.host
							}/api/v1/biller/${checkDSTV?.biller?.billerId?.toLowerCase()}`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = { ...returnData, dstv: data?.data?.cables?.dstv };
				} catch (error) {
					console.log({ error });
				}
			}

			if (checkDSTV?.biller?.billerId?.toLowerCase()?.includes("uzobest")) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${req?.headers.host}/api/v1/biller/uzobest`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						dstv: data?.cables?.filter(
							item => item?.type?.toUpperCase() === "DSTV"
						),
					};
				} catch (error) {
					console.log({ error });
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
				]?.includes(checkDSTV?.biller?.billerId?.toLowerCase())
			) {
				try {
					var resp = await axios.get(
							`${req?.protocol}://${
								req?.headers.host
							}/api/v1/biller/${checkDSTV?.biller?.billerId?.toLowerCase()}`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						dstv: data?.data?.cables?.packages?.dstv,
					};
				} catch (error) {
					console.log({ error });
				}
			}

			if (checkDSTV?.biller?.billerId?.toLowerCase()?.includes("clubkonnect")) {
				try {
					var resp = await axios.get(
							`https://www.nellobytesystems.com/APICableTVPackagesV2.asp`
						),
						data = resp?.data?.TV_ID?.DStv;
					returnData = {
						...returnData,
						dstv: data?.[0]?.PRODUCT?.map(it => {
							return {
								...it,
								code: it?.PACKAGE_ID,
								price: it?.PACKAGE_AMOUNT,
								cable: "dstv",
								name: it?.PACKAGE_NAME,
							};
						}),
					};
				} catch (error) {
					console.log({ error });
				}
			}

			if (checkDSTV?.biller?.billerId?.toLowerCase()?.includes("vtpass")) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${req?.headers.host}/api/v1/biller/vtpass`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						dstv: data?.data?.cables?.dstv,
					};
				} catch (error) {
					console.log({ error });
				}
			}
		}

		if (!type || type?.toLowerCase() === "gotv") {
			let checkGOTV = await CategoryModel.findOne({
				categoryId: { $regex: "gotv", $options: "i" },
			}).populate("biller");

			if (checkGOTV?.biller?.billerId?.toLowerCase()?.includes("ringo")) {
				let tokenBiller = await BillerModel.findOne({
					billerId: { $regex: "ringo", $options: "i" },
				});
				try {
					var resp = await axios.post(
						"https://www.api.ringo.ng/api/agent/p2",
						{
							serviceCode: "V-TV",
							type: "GOTV",
							smartCardNo: "2022188682",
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
					let data = resp?.data?.product ? resp?.data?.product : resp?.data;

					returnData = { ...returnData, gotv: data };
				} catch (error) {
					console.log(error.message);
				}
			}

			if (checkGOTV?.biller?.billerId?.toLowerCase()?.includes("clubkonnect")) {
				try {
					var resp = await axios.get(
							`https://www.nellobytesystems.com/APICableTVPackagesV2.asp`
						),
						data = resp?.data?.TV_ID?.GOtv;
					returnData = {
						...returnData,
						gotv: data?.[0]?.PRODUCT?.map(it => {
							return {
								...it,
								code: it?.PACKAGE_ID,
								price: it?.PACKAGE_AMOUNT,
								cable: "gotv",
								name: it?.PACKAGE_NAME,
							};
						}),
					};
				} catch (error) {
					console.log({ error });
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
					"sirpdata",
					"fordlink",
				]?.includes(checkGOTV?.biller?.billerId?.toLowerCase())
			) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${
								req?.headers.host
							}/api/v1/biller/${checkGOTV?.biller?.billerId?.toLowerCase()}`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;

					returnData = { ...returnData, gotv: data?.data?.cables?.gotv };
				} catch (error) {
					console.log({ error });
				}
			}

			if (checkGOTV?.biller?.billerId?.toLowerCase()?.includes("uzobest")) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${req?.headers.host}/api/v1/biller/uzobest`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						gotv: data?.cables?.filter(
							item => item?.type?.toUpperCase() === "GOTV"
						),
					};
				} catch (error) {
					console.log({ error });
				}
			}

			if (checkGOTV?.biller?.billerId?.toLowerCase()?.includes("vtpass")) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${req?.headers.host}/api/v1/biller/vtpass`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						gotv: data?.data?.cables?.gotv,
					};
				} catch (error) {
					console.log({ error });
				}
			}
			if (
				[
					"honourworld",
					"teetop",
					"moavoxpay",
					"kemtech",
					"vickybest",
					"mercyfound",
				]?.includes(checkGOTV?.biller?.billerId?.toLowerCase())
			) {
				try {
					var resp = await axios.get(
							`${req?.protocol}://${
								req?.headers.host
							}/api/v1/biller/${checkGOTV?.biller?.billerId?.toLowerCase()}`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						gotv: data?.data?.cables?.packages?.gotv,
					};
				} catch (error) {
					console.log({ error });
				}
			}
		}

		if (!type || type?.toLowerCase() === "startimes") {
			let checkSTARTV = await CategoryModel.findOne({
				categoryId: { $regex: "startime", $options: "i" },
			}).populate("biller");

			if (checkSTARTV?.biller?.billerId?.toLowerCase()?.includes("ringo")) {
				let tokenBiller = await BillerModel.findOne({
					billerId: { $regex: "ringo", $options: "i" },
				});
				try {
					var resp = await axios.post(
						"https://www.api.ringo.ng/api/agent/p2",
						{
							serviceCode: "V-TV",
							type: "STARTIMES",
							smartCardNo: "01831595848",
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
					let data = resp?.data?.product ? resp?.data?.product : resp?.data;

					// if (!Array.isArray(data)) {
					// 	let start = await StartimesModel.find(),
					// 		newStart = [];
					// 	if (start?.length > 0) {
					// 		for (let s = 0; s < start.length; s++) {
					// 			let datum = {
					// 				code: start?.[s]?.code,
					// 				price: start?.[s]?.price,
					// 				name: start?.[s]?.name,
					// 			};
					// 			newStart?.push(datum);
					// 		}
					// 		data = newStart;
					// 	}
					// }

					returnData = { ...returnData, startimes: data };
				} catch (error) {
					console.log(error.message);
				}
			}

			if (
				checkSTARTV?.biller?.billerId?.toLowerCase()?.includes("clubkonnect")
			) {
				try {
					var resp = await axios.get(
							`https://www.nellobytesystems.com/APICableTVPackagesV2.asp`
						),
						data = resp?.data?.TV_ID?.Startimes;
					returnData = {
						...returnData,
						startimes: data?.[0]?.PRODUCT?.map(it => {
							return {
								...it,
								code: it?.PACKAGE_ID,
								price: it?.PACKAGE_AMOUNT,
								cable: "startimes",
								name: it?.PACKAGE_NAME,
							};
						}),
					};
				} catch (error) {
					console.log({ error });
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
					"sirpdata",
					"fordlink",
				]?.includes(checkSTARTV?.biller?.billerId?.toLowerCase())
			) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${
								req?.headers.host
							}/api/v1/biller/${checkSTARTV?.biller?.billerId?.toLowerCase()}`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;

					returnData = {
						...returnData,
						startimes: data?.data?.cables?.startimes,
					};
				} catch (error) {
					console.log({ error });
				}
			}

			if (checkSTARTV?.biller?.billerId?.toLowerCase()?.includes("uzobest")) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${req?.headers.host}/api/v1/biller/uzobest`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						startimes: data?.cables?.filter(
							item => item?.type?.toUpperCase() === "STARTIMES"
						),
					};
				} catch (error) {
					console.log({ error });
				}
			}

			if (checkSTARTV?.biller?.billerId?.toLowerCase()?.includes("vtpass")) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${req?.headers.host}/api/v1/biller/vtpass`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						startimes: data?.data?.cables?.startimes,
					};
				} catch (error) {
					console.log({ error });
				}
			}

			if (
				[
					"honourworld",
					"teetop",
					"moavoxpay",
					"kemtech",
					"vickybest",
					"mercyfound",
				]?.includes(checkSTARTV?.biller?.billerId?.toLowerCase())
			) {
				try {
					var resp = await axios.get(
							`${req?.protocol}://${
								req?.headers.host
							}/api/v1/biller/${checkSTARTV?.biller?.billerId?.toLowerCase()}`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						startimes: data?.data?.cables?.packages?.startimes,
					};
				} catch (error) {
					console.log({ error });
				}
			}
		}

		if (!type || type?.toLowerCase() === "showmax") {
			let checkSHOWMAX = await CategoryModel.findOne({
				categoryId: { $regex: "showmax", $options: "i" },
			}).populate("biller");

			if (checkSHOWMAX?.biller?.billerId?.toLowerCase()?.includes("ringo")) {
				let tokenBiller = await BillerModel.findOne({
					billerId: { $regex: "ringo", $options: "i" },
				});
				try {
					var resp = await axios.post(
						"https://www.api.ringo.ng/api/agent/p2",
						{
							serviceCode: "SHVAL",
							type: "SHOWMAX",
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
					let data = resp?.data?.product ? resp?.data?.product : resp?.data;

					returnData = { ...returnData, showmax: data };
				} catch (error) {
					console.log(error.message);
				}
			}

			if (
				[
					"honourworld",
					"teetop",
					"moavoxpay",
					"kemtech",
					"vickybest",
					"mercyfound",
				]?.includes(checkSHOWMAX?.biller?.billerId?.toLowerCase())
			) {
				try {
					var resp = await axios.get(
							`${req?.protocol}://${
								req?.headers.host
							}/api/v1/biller/${checkSHOWMAX?.biller?.billerId?.toLowerCase()}`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data?.data?.cables?.packages?.showmax;

					returnData = {
						...returnData,
						showmax: data,
					};
				} catch (error) {
					console.log({ error });
				}
			}

			if (checkSHOWMAX?.biller?.billerId?.toLowerCase()?.includes("vtpass")) {
				try {
					var resp = await axios.get(
							`${
								req?.headers.host?.includes("localhost") ? "http" : "https"
							}://${req?.headers.host}/api/v1/biller/vtpass`,
							{
								headers: {
									"Authorization": req.header("Authorization"),
									"InApp": req?.header("Authorization"),
									"frontend-source": req?.header("frontend-source"),
								},
							}
						),
						data = resp?.data;
					returnData = {
						...returnData,
						showmax: data?.data?.cables?.showmax,
					};
				} catch (error) {
					console.log({ error });
				}
			}
		}

		if (type) {
			var typeRes;
			if (type?.toLowerCase() === "dstv") typeRes = returnData?.dstv;
			if (type?.toLowerCase() === "gotv") typeRes = returnData?.gotv;
			if (type?.toLowerCase() === "startimes") typeRes = returnData?.startimes;
			if (type?.toLowerCase() === "showmax") typeRes = returnData?.showmax;
		}

		let main = {
			msg: "Cables retrieved successfully",
			data: type ? typeRes : returnData,
		};

		let success = client.set(
			`${req?.method}${req?.originalUrl}`,
			main,
			60 * 30
		);

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const addCablesTypes = async (req, res) => {
	try {
		let { name, image, category } = req.body;

		var finalData = [],
			savedData = [],
			errArr = [];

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

		await dataValidationControl(
			res,
			[image],
			finalData,
			savedData,
			errArr,
			"image"
		);

		let findCablesExist = await CablesModel.findOne({
			name: name?.toUpperCase(),
		});

		if (findCablesExist)
			errArr?.push({
				msg: "Cables name exist",
				param: "name",
			});

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		var newSet = new CablesModel({
			name: name?.toUpperCase(),
			image: savedData?.[0],
			category,
		});
		await newSet.save();

		for (let f = 0; f < savedData.length; f++) {
			try {
				await ContentModel.findByIdAndUpdate(
					savedData[f],
					{
						reference: newSet?._id,
						user: req?.user?._id,
					},
					{ new: true }
				);
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}
		}

		res.json({
			msg: `Cables type ${name} added`,
			data: newSet,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const editCablesTypes = async (req, res) => {
	try {
		let { name, image } = req.body,
			{ cables } = req?.params;

		var finalData = [],
			savedData = [],
			errArr = [];

		let checkId = isValidObjectId(cables);

		if (!checkId)
			errArr?.push({
				msg: "Invalid cables id",
				param: "cables",
			});
		if (checkId) {
			var findCables = await CablesModel.findById(cables);

			if (!findCables)
				errArr.push({ msg: "Cables not found", param: "cables" });
		}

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

		let findCablesExist = await CablesModel.findOne({
			name: name?.toUpperCase(),
		});

		if (findCablesExist && findCablesExist?._id?.toString() !== cables)
			errArr?.push({
				msg: "Cables name exist",
				param: "name",
			});

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await CablesModel.findByIdAndUpdate(
			cables,
			{
				name: name ? name?.toUpperCase() : findCables?.name,
				image: !image?._id ? savedData?.[0] : image?._id,
			},
			{ new: true }
		);

		if (!image?._id) {
			for (let f = 0; f < savedData.length; f++) {
				try {
					await ContentModel.findByIdAndUpdate(
						savedData[f],
						{
							reference: findCables?._id,
							user: req?.user?._id,
						},
						{ new: true }
					);
					await ContentModel.findByIdAndDelete(findCables?.image, {
						new: true,
					});
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message);
				}
			}
		}

		let newSet = await CablesModel.findById(cables);

		res.json({
			msg: `Cables ${name ? name : findCables?.name} updated successfully`,
			data: newSet,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteCablesTypes = async (req, res) => {
	try {
		let { cables } = req?.params;

		var errArr = [];

		let checkId = isValidObjectId(cables);

		if (!checkId)
			errArr?.push({
				msg: "Invalid cables id",
				param: "cables",
			});
		if (checkId) {
			var findCables = await CablesModel.findById(cables);

			if (!findCables)
				errArr.push({ msg: "Cables not found", param: "cables" });
		}

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await ContentModel.deleteMany({ reference: cables }, { new: true });

		await CablesModel.findByIdAndDelete(cables, { new: true });

		res.json({
			msg: `Cables ${findCables?.name} deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getCablesType = async (req, res) => {
	try {
		let cables = await CablesModel.find().populate("category", "name enabler");

		let returnedData = [];

		for (let d = 0; d < cables.length; d++) {
			if (cables?.[d]?.category?.enabler !== "enable") {
				if (req?.user?.privilege === "superadmin")
					returnedData?.push(cables?.[d]);
			} else {
				returnedData?.push(cables?.[d]);
			}
		}

		let main = { msg: "Cables retrieved successfully", data: returnedData };

		let success = client.set(
			`${req?.method}${req?.originalUrl}`,
			main,
			60 * 30
		);

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const buyCablesPlan = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();

		if (req?.user?.privilege !== "superadmin")
			if (usecase?.[0]?.cables !== "enable")
				return ErrorResponse(
					res,
					400,
					"This service is currently not available, please try again later",
					"cables"
				);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		var {
				type,
				smartCardNo,
				productsCode,
				packagename,
				amount,
				pin,
				dstvaddonCode,
				apiRefId,
				callbackUrl,
			} = req.body,
			errArr = [];

		var findCablesId = await CablesModel.findOne({
			name: type?.toUpperCase(),
		});

		if (!findCablesId)
			errArr?.push({
				msg: "Cables not found, kindly double check",
				param: "name",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, "", "", errArr);

		var findPlanId = await CategoryModel.findOne(
			findCablesId?.category
		).populate("biller");

		if (!findPlanId)
			return ErrorResponse(
				res,
				400,
				"Cable type not found, kindly double check",
				"category"
			);

		if (req?.user?.privilege !== "superadmin")
			if (findPlanId?.enabler !== "enable")
				return ErrorResponse(
					res,
					400,
					"Service is not available at the moment, kindly check back later",
					"enabler"
				);

		let findRef = await BlacklistModel.findOne({
			reference: smartCardNo,
			type: "smartCardNo",
		});

		if (findRef)
			return ErrorResponse(
				res,
				400,
				"You cannot buy this product; please contact support for assistance.",
				"reference"
			);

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
				type: "cables",
				createdAt: {
					$gte: dateInit,
				},
				channel: req?.userAuth,
			};
			if (req?.userAuth === "api") {
				checker = {
					...checker,
					"properties.smartCardNo": smartCardNo?.split(" ")?.join(""),
					"properties.type": type,
				};
			} else {
				checker = {
					...checker,
					"deviceProperties.ip": req?.deviceInfo?.ip,
				};
			}

			let findTransInit = await TransactionModel.find(checker);
			currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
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

		let nameType = "",
			dataRes;
		if (type?.toUpperCase() === "SHOWMAX") {
			if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("ringo")) {
				nameType = "ringo";
			}
			if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("vtpass")) {
				nameType = "vtpass";
			}
		} else {
			if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("ringo")) {
				nameType = "ringo";
			}
			if (
				findPlanId?.biller?.billerId?.toLowerCase()?.includes("honourworld")
			) {
				nameType = "honourworld";
			}
			if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("rpi")) {
				nameType = "rpi";
			}
			if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("chosen")) {
				nameType = "chosen";
			}
			if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("uzobest")) {
				nameType = "uzobest";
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
			if (
				findPlanId?.biller?.billerId?.toLowerCase()?.includes("clubkonnect")
			) {
				nameType = "clubkonnect";
			}
			if (
				[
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
					"sirpdata",
					"fordlink",
					"mercyfound",
				]?.includes(findPlanId?.biller?.billerId?.toLowerCase())
			) {
				nameType = findPlanId?.biller?.billerId?.toLowerCase();
			}
		}

		if (!nameType) {
			currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Service is not available at the moment, kindly check back later",
					param: "biller",
					details: "No biller available for this service",
				},
			]);
		}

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
				currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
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
				amount: 100,
				reference: getUniquePasscode(10),
				statusText: "pending",
				domain: req?.userDomain,
				channel: req?.userAuth,
				prevBalance: Number(200),
				balance: Number(200) - Number(100),
				transactionType: findPlanId?.categoryId,
				item_id,
				user: req?.user?._id,
				type: "cables",
				provider: nameType,
				deviceProperties: req?.deviceInfo,
				properties: {
					type,
					smartCardNo,
					amount: 100,
					productsCode,
					packagename,
				},
				description: `${type} cable purchase of NGN ${100} ${
					type?.toUpperCase() !== "STARTIMES" ? `of ${packagename}` : ""
				} for ${smartCardNo}`,
			});
			newPendingTransaction?.save();
		}

		if (type?.toUpperCase() === "SHOWMAX") {
			let errArr = [];

			if (!productsCode)
				errArr.push({ msg: "Product code required", param: "productsCode" });
			if (!packagename)
				errArr.push({ msg: "Package name required", param: "packagename" });

			if (errArr?.length > 0)
				return ErrorResponse(res, 400, null, null, errArr);
		}

		if (type?.toUpperCase() !== "STARTIMES" && nameType !== "ringo") {
			let errArr = [];

			if (!productsCode)
				errArr.push({ msg: "Product code required", param: "productsCode" });
			if (!packagename)
				errArr.push({ msg: "Package name required", param: "packagename" });

			if (errArr?.length > 0)
				return ErrorResponse(res, 400, null, null, errArr);
		}
		if (type?.toUpperCase() === "STARTIMES" && nameType === "ringo") {
			if (!amount)
				return ErrorResponse(res, 400, "Amount is required", "amount");

			if (Number(amount) <= 0)
				return ErrorResponse(
					res,
					400,
					"Invalid amount, kindly double check",
					"amount"
				);
		}
		console.log({ nameType });

		try {
			var res1 = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/cables?type=${type}`,
					{
						headers: {
							Authorization: req.header("Authorization"),
							InApp: req?.header("Authorization"),
						},
					}
				),
				data = res1?.data?.data?.data
					? res1?.data?.data?.data
					: res1?.data?.data
					? res1?.data?.data
					: res1?.data;
		} catch (error) {
			console.log({
				errorAPI: error.response?.data,
				message: error?.message,
			});
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? `Service currently unavailable, try again later.${
							req?.user?.isAdmin
								? ` ${nameType?.toUpperCase()} returned ${er}`
								: ""
					  }`
					: er,
				nameType
			);
		}
		console.log({ data }, nameType);
		var findThis =
			["vtpass", "ringo", "sirpdata"]?.includes(nameType) && Array.isArray(data)
				? data?.find(
						item => item?.name === packagename && item?.code === productsCode
				  )
				: Array?.isArray(data)
				? data?.find(
						item =>
							item?.package === packagename && item?.cable === productsCode
				  )
				: null;

		var findThisTwo;
		if (dstvaddonCode && type?.toUpperCase() === "DSTV") {
			findThisTwo = dataAddon?.find(item => item?.code === dstvaddonCode);
			if (!findThisTwo)
				return ErrorResponse(
					res,
					400,
					"Cable Plan Addon not found",
					"dstvaddonCode"
				);
		}

		var findThis =
			[
				"ringo",
				"honourworld",
				"vtpass",
				"teetop",
				"moavoxpay",
				"kemtech",
				"clubkonnect",
				"vickybest",
				"sirpdata",
				"mercyfound",
			]?.includes(nameType) && Array.isArray(data)
				? data?.find(
						item => item?.name === packagename && item?.code === productsCode
				  )
				: Array?.isArray(data)
				? data?.find(
						item =>
							item?.package === packagename && item?.cable === productsCode
				  )
				: null;

		console.log({ findThis });
		if (!Array.isArray(data) && type?.toUpperCase() !== "STARTIMES")
			if (!findThis)
				return ErrorResponse(res, 400, "Cable Plan not found", "cables");

		if (errArr?.length > 0) return ErrorResponse(res, 400, "", "", errArr);

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});

		var wallet = await WalletModel.findOne({ user: req?.user?._id }),
			factorPrice = Number(
				type?.toUpperCase() === "STARTIMES"
					? !["ringo", "honourworld"]?.includes(nameType)
						? findThis?.plan_amount
							? findThis?.plan_amount
							: findThis?.price
							? findThis?.price
							: amount
						: Array.isArray(data) && data?.length > 0
						? findThis?.price
						: amount
					: findThis?.price
			);

		if (dstvaddonCode && type?.toUpperCase() === "DSTV") {
			factorPrice = Number(factorPrice) + Number(findThisTwo?.price);
		}
		console.log({ factorPrice, findThis, findThisTwo });
		if (!factorPrice)
			return ErrorResponse(res, 400, "", "", [
				{
					msg: "Request could not be completed at the moment, please try again later",
					path: "price",
					details: "Could not determine price",
				},
			]);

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
								: "Insufficient fund on datamesolution account",
					},
				]);
		}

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

		let today = moment(moment().subtract(24, "hours"));
		let date = today.toISOString();

		try {
			var item_id = await getSerialNo(res, TransactionModel, `TN|C`, {
				user: req?.user?._id,
				type: "cables",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message, "model");
		}

		var debitWallet =
			req?.userDomain === "test" ? wallet?.test_available : wallet?.available;

		let update1 =
			req?.userDomain === "test"
				? { $inc: { test_available: -Number(factorPrice) } }
				: { $inc: { available: -Number(factorPrice) } };

		await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);

		let resBuy;
		if (req?.userDomain === "live") {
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
							? `https://thechosendata.com/api/cablessub/`
							: nameType === "husmo"
							? `https://husmodataapi.com/api/cablessub/`
							: nameType === "datastation"
							? `${
									envAlt?.datastationUrl ||
									process.env.DATASTATION_URL ||
									"https://datastation.com.ng"
							  }/api/cablessub/`
							: nameType === "rossytechs"
							? `https://rossytechs.com/api/cablessub/`
							: nameType === "kvdata"
							? `https://kvdata.net/api/cablessub/`
							: nameType === "gladtidingsdata"
							? `https://gladtidingsdata.com/api/cablessub/`
							: nameType === "geodnatechsub"
							? `https://geodnatechsub.com/api/cablessub/`
							: nameType === "bello-ventures"
							? `https://bello-ventures.com/api/cablessub/`
							: nameType === "fordlink"
							? `https://fordlink.net/api/cablessub/`
							: nameType === "uzobestgsm"
							? `https://uzobestgsm.com/api/cablessub/`
							: nameType === "datamesolution"
							? `https://datamesolution.com/api/cablessub/`
							: nameType === "maskawasub"
							? `https://maskawasub.com/api/cablessub/`
							: `https://www.rpidatang.com/api/cablessub/`,
						{
							smart_card_number: smartCardNo,
							cableplan: findThis?.cableplan_id,
							cablename: findThis?.cablenameId,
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
								: resBuy?.data?.Status?.toLowerCase() === "pending"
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
							cables: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
						},
						nameType
					);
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
							type: "cables",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								smartCardNo,
								productsCode,
								packagename,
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
							code: dataRes?.code,
							description: `${type} ${
								packagename ? packagename : ""
							} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "cables", nameType);
						let er = resBuy?.data?.api_response;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `cables-${nameType}`,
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
					console.log({ errorAPI: resErr }, "cables", nameType);

					let message = resErr?.api_response?.split(". ");
					dataRes = {
						code: resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
						reference: resErr?.data?.ident,
						message: Array?.isArray(message)
							? message?.[0] || message?.toString()
							: resErr?.api_response || resErr?.data?.Status || "failed",
					};

					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "cables",
						transactionType: findPlanId?.categoryId,
						deviceProperties: req?.deviceInfo,
						properties: {
							type,
							smartCardNo,
							productsCode,
							packagename,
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
						description: `${type} ${
							packagename ? packagename : ""
						} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					console.log({ errorAPI: resErr }, "cables", nameType);
					let er = resErr?.error
						? resErr?.error?.[0]
						: error?.message
						? error?.message
						: error;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: newTransactionFailed?.code,
						reference: item_id,
						error: [
							{
								param: `cables-${nameType}`,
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
					let sendData =
						type?.toLowerCase() === "startimes"
							? {
									serviceCode: "P-TV",
									smartCardNo,
									request_id: item_id,
									price: factorPrice || amount,
									type: type?.toUpperCase(),
							  }
							: type?.toLowerCase() === "showmax"
							? {
									serviceCode: "SHPAY",
									request_id: item_id,
									amount: factorPrice || amount,
									phone: smartCardNo,
									type: type?.toUpperCase(),
									package: packagename,
									subscriptionType: productsCode,
									subscriptionPeriod: 1,
							  }
							: {
									serviceCode: "P-TV",
									name: packagename,
									smartCardNo,
									type: type?.toUpperCase(),
									period: 1,
									code: productsCode,
									request_id: item_id,
							  };
					if (dstvaddonCode && type?.toUpperCase() === "DSTV") {
						sendData = {
							...sendData,
							hasAddon: "True",
							addondetails: {
								name: findThisTwo?.name,
								addoncode: findThisTwo?.code,
							},
						};
					}
					resBuy = await axios.post(
						`https://www.api.ringo.ng/api/agent/p2`,
						sendData,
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
					console.log({ cables: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "300") {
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
							type: "cables",
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								smartCardNo,
								productsCode,
								packagename,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
								dstvaddonCode,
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
							description: `${type} ${
								packagename ? packagename : ""
							} Cables Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${smartCardNo}`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req
						// );
						console.log({ errorAPI: resBuy?.data }, "cables", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									param: `cables-${nameType}`,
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
							type: "cables",
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								smartCardNo,
								productsCode,
								packagename,
								amount: factorPrice,
								resData: resErr,
								dstvaddonCode,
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
							description: `${type} ${
								packagename ? packagename : ""
							} Cables Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${smartCardNo}`,
							code: resErr?.code ? resErr?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req
						// );
						console.log({ errorAPI: resErr }, "cables", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									param: `cables-${nameType}`,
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
							"cables side"
						);
					}
				}
			}

			if (nameType === "clubkonnect") {
				let tokenBiller = await BillerModel.findOne({
					billerId: { $regex: "clubkonnect", $options: "i" },
				});
				try {
					let url = `https://www.nellobytesystems.com/APICableTVV1.asp?UserID=${
						tokenBiller?.apiKey || process.env.CLUBKONNECT_USERID
					}&APIKey=${
						tokenBiller?.secondApiKey || process.env.CLUBKONNECT_API_KEY
					}&CableTV=${type?.toLowerCase()}&Package=${
						findThis.code
					}&SmartCardNo=${smartCardNo}&PhoneNo=${req?.user?.telephone}${
						envAlt?.clubkonnectCallbackUrl || process.env.CLUBKONNECT_CALLBACK
							? `&CallBackURL=${
									envAlt?.clubkonnectCallbackUrl ||
									process.env.CLUBKONNECT_CALLBACK
							  }`
							: ""
					}&RequestID=${item_id}`;
					resBuy = await axios.get(url);

					var data = resBuy?.data?.data ? resBuy?.data?.data : resBuy?.data;
					dataRes = {
						code: data?.status === "ORDER_RECEIVED" ? 400 : 300,
						message: data?.status,
						msg: data?.status,
						reference: data?.orderid,
					};
					console.log({ data, dataRes, resBuy: resBuy?.data, url });
					if (data?.status !== "ORDER_RECEIVED") {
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
							type: "cables",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								smartCardNo,
								productsCode,
								packagename,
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
							code: dataRes?.code,
							description: `${type} ${
								packagename || ""
							} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "cables", nameType);
						let er = resBuy?.data?.status;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `cables-${nameType}`,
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
					if (resErr?.status !== "ORDER_RECEIVED" || !resErr) {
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
							user: req?.user?._id,
							type: "cables",
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								smartCardNo,
								productsCode,
								packagename,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code: resErr
										? resErr?.status === "ORDER_RECEIVED"
											? 400
											: 300
										: 300,
									reference: resErr?.orderid,
									msg: resErr?.status,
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
							reference: resErr?.reference || getUniquePasscode(10),
							statusText: resErr?.status || "failed",
							description: `${type} ${
								packagename || ""
							} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
							provider: nameType,
							code: resErr ? (resErr?.code === 424 ? 300 : 400) : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "cables", nameType);
						let er = resErr?.status || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr
								? resErr?.status === "ORDER_RECEIVED"
									? 400
									: 300
								: 300,
							reference: item_id,
							error: [
								{
									param: `cables-${nameType}`,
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
							code: 400,
							msg: resErr?.status,
							reference: resErr?.orderid,
						};
						resBuy = error?.response;
					}
				}
			}

			if (nameType === "uzobest") {
				try {
					resBuy = await axios.post(
						`https://uzobestgsm.ng/api/v1/purchase_cable`,
						{
							phone: req?.user?.telephone?.split(" ")?.join(""),
							iuc: smartCardNo,
							cable_id: findThis?.cable_id,
							customer_reference: item_id,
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
						msg: resBuy?.data?.response || resBuy?.data?.message,
					};
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.status?.toLowerCase() !== "pending") {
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
							type: "cables",
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								smartCardNo,
								productsCode,
								packagename,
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
							description: `${type} ${disco} Cables Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: resErr?.status?.toLowerCase() === "pending" ? 400 : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req
						// );
						console.log({ errorAPI: resErr }, "cables", nameType);
						let er = resErr?.response || resErr?.message || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.status?.toLowerCase() === "pending" ? 400 : 300,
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
							"cables side"
						);
					}
				}
			}

			// if (nameType === "honourworld") {
			// 	try {
			// 		resBuy = await axios.post(
			// 			`https://api.honourworld.com/api/v1/purchase/cabletv`,
			// 			{
			// 				type,
			// 				smartCardNo,
			// 				amount: factorPrice,
			// 				productsCode,
			// 				packagename,
			// 			},
			// 			{
			// 				headers: {
			// 					Authorization: `Bearer ${
			// 						tokenBiller?.apiKey
			// 							? tokenBiller?.apiKey
			// 							: process.env.HONOURWORLD_API_KEY
			// 					}`,
			// 				},
			// 			}
			// 		);
			// 		console.log(
			// 			{
			// 				cables: resBuy?.data,
			// 				amount: factorPrice,
			// 				email: req?.user?.email,
			// 			},
			// 			nameType
			// 		);
			// 		dataRes = {
			// 			code:
			// 				resBuy?.data?.status?.toString() === "200"
			// 					? 200
			// 					: resBuy?.data?.status?.toString() === "300"
			// 					? 300
			// 					: 400,
			// 			reference: resBuy?.data?.reference
			// 				? resBuy?.data?.reference
			// 				: item_id,
			// 			msg: resBuy?.data?.message,
			// 		};

			// 		if (resBuy?.data?.code?.toString() !== "200") {
			// 			let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
			// 			let update1 =
			// 				req?.userDomain === "test"
			// 					? {
			// 							test_available:
			// 								Number(wallet2?.test_available) + Number(factorPrice),
			// 					  }
			// 					: {
			// 							available: Number(wallet2?.available) + Number(factorPrice),
			// 					  };
			// 			await WalletModel.findOneAndUpdate(
			// 				{ user: req?.user?._id },
			// 				update1
			// 			);
			// 			var newTransactionFailed = new TransactionModel({
			// 				item_id,
			// 				transactionType: findPlanId?.categoryId,
			// 				provider: nameType,
			// 				user: req?.user?._id,
			// 				type: "cables",
			// 				deviceProperties: req?.deviceInfo,
			// 				properties: {
			// 					type,
			// 					smartCardNo,
			// 					productsCode,
			// 					packagename,
			// 					amount: factorPrice,
			// 					resData: resBuy?.data,
			// 					dataRes,
			// 				},
			// 				amount: factorPrice,
			// 				domain: req?.userDomain,
			// 				channel: req?.userAuth,
			// 				prevBalance:
			// 					req?.userDomain === "test"
			// 						? wallet?.test_available
			// 						: wallet?.available,
			// 				balance:
			// 					req?.userDomain === "test"
			// 						? wallet?.test_available
			// 						: wallet?.available,
			// 				status: false,
			// 				reference: resBuy?.data?.reference
			// 					? resBuy?.data?.reference
			// 					: item_id,
			// 				statusText: resBuy?.data?.message
			// 					? resBuy?.data?.message
			// 					: "failed",
			// 				description: `${type} ${
			// 					packagename ? packagename : ""
			// 				} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
			// 				code: dataRes?.code ? dataRes?.code : 300,
			// 			});

			// 			newTransactionFailed?.save();
			// 			console.log({ errorAPI: resBuy?.data }, "cables");
			// 			let er = resBuy?.data?.message;
			// 			return ErrorResponse(res, 400, null, null, null, {
			// 				code: resBuy?.data?.code,
			// 				reference: item_id,
			// 				error: [
			// 					{
			// 						param: nameType,
			// 						msg:
			// 							er === "Server Error" || er?.includes("getaddrinfo")
			// 								? `Service currently unavailable, try again later.${
			// 										req?.user?.isAdmin
			// 											? ` ${nameType?.toUpperCase()} returned ${er}`
			// 											: ""
			// 								  }`
			// 								: er,
			// 					},
			// 				],
			// 			});
			// 		}
			// 	} catch (error) {
			// 		let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
			// 		let update1 =
			// 			req?.userDomain === "test"
			// 				? {
			// 						test_available:
			// 							Number(wallet2?.test_available) + Number(factorPrice),
			// 				  }
			// 				: {
			// 						available: Number(wallet2?.available) + Number(factorPrice),
			// 				  };
			// 		await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
			// 		let resErr = error.response?.data;
			// 		var newTransactionFailed = new TransactionModel({
			// 			transactionType: findPlanId?.categoryId,
			// 			provider: nameType,
			// 			item_id,
			// 			user: req?.user?._id,
			// 			deviceProperties: req?.deviceInfo,
			// 			type: "cables",
			// 			properties: {
			// 				type,
			// 				smartCardNo,
			// 				productsCode,
			// 				packagename,
			// 				amount: factorPrice,
			// 				resData: resErr,
			// 			},
			// 			status: false,
			// 			code: resErr?.code ? resErr?.code : 300,
			// 			reference: resErr?.reference
			// 				? resErr?.reference
			// 				: getUniquePasscode(10),
			// 			statusText: resErr?.message ? resErr?.message : "failed",
			// 			description: `${type} ${
			// 				packagename ? packagename : ""
			// 			} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
			// 			amount: factorPrice,
			// 			domain: req?.userDomain,
			// 			channel: req?.userAuth,
			// 			prevBalance:
			// 				req?.userDomain === "test"
			// 					? wallet?.test_available
			// 					: wallet?.available,
			// 			balance:
			// 				req?.userDomain === "test"
			// 					? wallet?.test_available
			// 					: wallet?.available,
			// 		});
			// 		newTransactionFailed?.save();

			// 		console.log({ errorAPI: resErr, message: error?.message }, "cables");
			// 		let er = resErr?.message ? resErr?.message : error?.message;
			// 		return ErrorResponse(res, 400, null, null, null, {
			// 			code: resErr?.code,
			// 			reference: item_id,
			// 			error: [
			// 				{
			// 					param: `cables-${nameType}`,
			// 					msg:
			// 						er === "Server Error" || er?.includes("getaddrinfo")
			// 							? `Service currently unavailable, try again later.${
			// 									req?.user?.isAdmin
			// 										? ` ${nameType?.toUpperCase()} returned ${er}`
			// 										: ""
			// 							  }`
			// 							: er,
			// 				},
			// 			],
			// 		});
			// 	}
			// }

			if (nameType === "vtpass") {
				try {
					resBuy = await axios.post(
						process.env?.MY_ENV === "production"
							? `https://vtpass.com/api/pay`
							: `https://sandbox.vtpass.com/api/pay`,
						{
							phone: req?.user?.telephone?.split(" ")?.join(""),
							serviceID: type?.toLowerCase(),
							request_id: item_id?.slice(item_id?.lastIndexOf("|") + 1),
							variation_code: productsCode,
							billersCode: smartCardNo,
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
						voucher: resBuy?.data?.purchased_code,
					};
					console.log(
						{
							cables: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
						},
						nameType
					);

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
							type: "cables",
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								smartCardNo,
								productsCode,
								packagename,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							description: `${type} ${
								packagename ? packagename : ""
							} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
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
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "cables", nameType);
						let er = dataRes?.msg;
						await PendingTransactionModel.deleteMany(
							newPendingTransaction?._id
						);
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `cables-${nameType}`,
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
						type: "cables",
						deviceProperties: req?.deviceInfo,
						properties: {
							type,
							smartCardNo,
							productsCode,
							packagename,
							amount: factorPrice,
							resData: resBuy?.data,
						},
						description: `${type} ${
							packagename ? packagename : ""
						} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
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
						code: resErr?.code ? resErr?.code : 300,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					console.log({ errorAPI: resErr }, "cables", nameType);
					let er = resErr?.message ? resErr?.message : error?.message;
					await PendingTransactionModel.deleteMany(newPendingTransaction?._id);
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code ? resErr?.code : 300,
						reference: item_id,
						error: [
							{
								param: `cables-${nameType}`,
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

			if (nameType === "sirpdata") {
				try {
					resBuy = await axios.post(
						`https://sirpdata.com/api/cabletv`,
						{
							cableType: type?.toLowerCase(),
							ref: item_id?.slice(item_id?.lastIndexOf("|") + 1),
							bouquetId: productsCode,
							smartcardNo: smartCardNo,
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
						code: resBuy?.data?.code?.toString()?.starsWith("2")
							? 200
							: resBuy?.data?.code?.toString()?.starsWith("4")
							? 300
							: 400,
						reference: resBuy?.data?.description?.ourRef || item_id,
						msg:
							resBuy?.data?.description?.trueResponse ||
							resBuy?.data?.description?.errorResponse ||
							resBuy?.data?.description?.narration,
						voucher: resBuy?.data?.purchased_code,
					};
					console.log(
						{
							cables: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
						},
						nameType
					);

					if (dataRes?.code === 300) {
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
							type: "cables",
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								smartCardNo,
								productsCode,
								packagename,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							description: `${type} ${
								packagename ? packagename : ""
							} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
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
							statusText: dataRes?.msg || "failed",
							code: dataRes?.code || 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "cables", nameType);
						let er = dataRes?.msg;
						await PendingTransactionModel.deleteMany(
							newPendingTransaction?._id
						);
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `cables-${nameType}`,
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
						type: "cables",
						deviceProperties: req?.deviceInfo,
						properties: {
							type,
							smartCardNo,
							productsCode,
							packagename,
							amount: factorPrice,
							resData: resBuy?.data,
						},
						description: `${type} ${
							packagename ? packagename : ""
						} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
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
						statusText: resErr?.description?.errorResponse || "failed",
						code: resErr?.code ? resErr?.code : 300,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					console.log({ errorAPI: resErr }, "cables", nameType);
					let er = newTransactionFailed?.statusText || error?.message;
					await PendingTransactionModel.deleteMany(newPendingTransaction?._id);
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code || 300,
						reference: item_id,
						error: [
							{
								param: `cables-${nameType}`,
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
						`/cables/buy`,
						{
							type,
							smartCardNo,
							amount: factorPrice,
							productsCode,
							packagename,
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
							cables: resBuy?.data,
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
						reference: resBuy?.data?.reference || item_id,
						msg: resBuy?.data?.message || resBuy?.data?.msg,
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
							type: "cables",
							deviceProperties: req?.deviceInfo,
							properties: {
								type,
								smartCardNo,
								productsCode,
								packagename,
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
							description: `${type} ${
								packagename ? packagename : ""
							} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});

						newTransactionFailed?.save();
						console.log({ errorAPI: resBuy?.data }, "cables");
						let er = resBuy?.data?.message || resBuy?.data?.msg;
						await PendingTransactionModel.deleteMany(
							newPendingTransaction?._id
						);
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
						type: "cables",
						properties: {
							type,
							smartCardNo,
							productsCode,
							packagename,
							amount: factorPrice,
							resData: resErr,
						},
						status: false,
						code: resErr?.code ? resErr?.code : 300,
						reference: resErr?.reference
							? resErr?.reference
							: getUniquePasscode(10),
						statusText: resErr?.error?.[0]?.msg
							? Array.isArray(resErr?.error?.[0]?.msg)
								? resErr?.error?.[0]?.msg?.[0]
								: resErr?.error?.[0]?.msg?.toString()
							: "failed",
						description: `${type} ${
							packagename ? packagename : ""
						} cables purchase of NGN ${factorPrice} for ${smartCardNo}`,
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

					console.log({ errorAPI: resErr, message: error?.message }, "cables");
					let er = resErr?.error?.[0]?.msg || resErr?.message || error?.message;
					await PendingTransactionModel.deleteMany(newPendingTransaction?._id);
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code,
						reference: item_id,
						error: [
							{
								param: `cables-${nameType}`,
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
					nameType
				);

		var actualAmount = factorPrice;

		if (nameType === "ringo") {
			actualAmount = resBuy?.data?.amountCharged;
		}
		if (nameType === "sirpdata") {
			actualAmount = resBuy?.data?.description?.amountCharged;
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
			type: "cables",
			provider: nameType,
			deviceProperties: req?.deviceInfo,
			properties: {
				type,
				smartCardNo,
				amount: factorPrice,
				productsCode,
				packagename,
				resData: resBuy?.data,
				dataRes,
				voucher: dataRes?.voucher,
			},
			amount: factorPrice,
			actualAmount,
			reference: dataRes?.reference
				? dataRes?.reference
				: getUniquePasscode(10),
			statusText: dataRes?.msg ? dataRes?.msg : "success",
			description: `${type} cable purchase of NGN ${factorPrice} ${
				type?.toUpperCase() !== "STARTIMES" ? `of ${packagename}` : ""
			} for ${smartCardNo}`,
			channel: req?.userAuth,
			domain: req?.userDomain,
			prevBalance: Number(debitWallet),
			balance: Number(debitWallet) - Number(factorPrice),
			code: dataRes?.code || 200,
			transactionType: findPlanId?.categoryId,
			apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
			callbackUrl: callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
		});
		newTransaction?.save();

		try {
			var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
				user: req?.user?._id,
				title: "wallet",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message, "model");
		}

		var newHistory = new WalletHistory({
			transaction: newTransaction?._id,
			user: req?.user?._id,
			prevBalance: Number(debitWallet),
			balance: Number(debitWallet) - Number(factorPrice),
			usage: "cables",
			description: packagename,
			amount: factorPrice,
			item_id: wallet_item_id,
			channel: req?.userAuth,
			deviceProperties: req?.deviceInfo,
			domain: req?.userDomain,
		});

		await newHistory?.save();

		let settings = await SettingsModel.find(),
			commission = 1;

		if (settings?.length > 0) {
			commission = settings?.[0]?.cablesCommission;
			if (req?.user?.privilege === "reseller")
				commission =
					settings?.[0]?.cablesResellerCommission ||
					settings?.[0]?.cablesCommission;
			if (req?.user?.privilege === "standalone")
				commission =
					settings?.[0]?.cablesStandaloneCommission ||
					settings?.[0]?.cablesCommission;
		}

		var returnValue = (commission / 100) * Number(factorPrice);

		try {
			var commission_item_id = await getSerialNo(res, WalletHistory, `WH|C`, {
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

		var debitCommission =
			req?.userDomain === "test" ? wallet?.test_commission : wallet?.commission;

		var newHistory2 = new WalletHistory({
			transaction: newTransaction?._id,
			user: req?.user?._id,
			prevBalance: Number(debitCommission),
			balance: Number(debitCommission) + Number(returnValue),
			title: "commission",
			type: "credit",
			usage: "cables",
			description: packagename,
			amount: returnValue,
			item_id: commission_item_id,
			deviceProperties: req?.deviceInfo,
			channel: req?.userAuth,
			domain: req?.userDomain,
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

		let referral = await ReferralModel.findOne({ user: req?.user?._id });

		if (referral) {
			if (usecase?.[0]?.referralBonus === "enable") {
				let walletUser = await WalletModel.findOne({
					user: referral?.referee,
				});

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
						description: `Cables referral bonus for user ${req?.user?.lastName} ${req?.user?.firstName}`,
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
			}
		}

		await PendingTransactionModel.deleteMany(newPendingTransaction?._id);
		currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());

		res.json({
			msg: `${type} cables purchase NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} ${
				type?.toUpperCase() !== "STARTIMES" ? `of ${packagename}` : ""
			} to ${smartCardNo} ${
				newTransaction?.code?.toString() === "200"
					? "was successful"
					: "pending"
			}`,
			data:
				req?.userAuth === "api"
					? {
							code: dataRes?.code ? dataRes?.code : 200,
							reference: item_id,
							description: newTransaction?.description,
							message: newTransaction?.statusText,
							type: newTransaction?.type,
							voucher: dataRes?.voucher,
					  }
					: { ...newTransaction?._doc, user: req?.user },
		});
	} catch (error) {
		if (newHistory) {
			await WalletHistory.findByIdAndDelete(newHistory?._id);
		}
		if (newTransaction)
			await TransactionModel.findByIdAndDelete(newTransaction?._id);
		if (newHistory2) {
			await WalletHistory.findByIdAndDelete(newHistory2?._id);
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

export const getClubKonnectCables = async () => {
	try {
		let resp = await axios.get(
			`https://www.nellobytesystems.com/APICableTVPackagesV2.asp`
		);

		let newData = resp?.data?.TV_ID;

		console.log({
			data: newData,
			dstv: newData?.DStv,
			gotv: newData?.GOtv,
			startimes: newData?.Startimes,
		});
	} catch (error) {
		console.log({ error: error?.message }, "cables");
	}
};
// getClubKonnectCables();

export const FilterCablesCurrent = () => {
	currentUsers = currentUsers?.filter(
		it => moment.duration(moment(it?.time).diff(moment())).asMinutes() > 5
	);
};
