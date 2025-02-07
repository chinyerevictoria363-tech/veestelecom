import express from "express";
import {
	UserActive,
	UserAuth,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
} from "../Middlewares/Auth.js";
import { check, validationResult } from "express-validator";
import axios from "axios";
import {
	ErrorResponse,
	getUniquePasscode,
	numberWithCommas,
} from "../Middlewares/ClassExports.cjs";
import BillerModel from "../Models/BillerModel.js";
import CategoryModel from "../Models/CategoryModel.js";
import ProductModel from "../Models/ProductModel.js";
import TransactionModel from "../Models/TransactionModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import WalletModel from "../Models/WalletModel.js";
import { getSerialNo } from "../Controllers/DataController.js";
import UseCaseModel from "../Models/UseCaseModel.js";
import moment from "moment";
import { MaximumLimiter } from "../Middlewares/RateLimiter.js";

let router = express.Router();
router.route("/verify").post(
	UserAuth,
	UserActive,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
	MaximumLimiter,
	[
		check("verify", "User NIN/Telephone is required").isLength({
			max: 11,
			min: 11,
		}),
	],
	async (req, res) => {
		try {
			let errors = validationResult(req);
			if (!errors.isEmpty())
				return res.status(400).json({
					error: errors.array(),
				});
			var { verify, searchType, apiRefId } = req?.body,
				usecase = await UseCaseModel.find();

			let productCheck = await ProductModel.findOne({
				name: { $regex: "nin", $options: "i" },
			});

			var findPlanId = await CategoryModel.findOne({
				product: productCheck?._id,
				categoryId: { $regex: "nin", $options: "i" },
			}).populate("biller");

			if (!findPlanId)
				return ErrorResponse(
					res,
					400,
					"Plan Id not found, kindly double check",
					"verify"
				);

			if (!req?.user?.isAdmin)
				if (findPlanId?.enabler !== "enable")
					return ErrorResponse(
						res,
						400,
						"Service is not available at the moment, kindly check back later",
						"verify"
					);

			if (searchType) {
				if (!["nin", "phone"]?.includes(searchType))
					return ErrorResponse(res, 400, "", "", [
						{
							msg: "Invalid searchType type",
							path: "searchType",
							suggesstions: ["nin", "phone"],
						},
					]);
			} else {
				searchType = "nin";
			}

			var wallet = await WalletModel.findOne({ user: req?.user?._id }),
				factorPrice = 100;

			if (usecase?.length > 0) {
				if (req?.user?.privilege === "reseller") {
					factorPrice = Number(usecase?.[0]?.verifyReseller || 100);
				} else if (req?.user?.privilege === "standalone") {
					factorPrice = Number(usecase?.[0]?.verifyStandalone || 100);
				} else {
					factorPrice = Number(usecase?.[0]?.verifyUser || 100);
				}
			}

			if (req?.userDomain === "test") {
				if (Number(factorPrice) >= Number(wallet?.test_available))
					return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
			}

			if (req?.userDomain === "live") {
				if (Number(factorPrice) >= Number(wallet?.available))
					return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
			}

			try {
				let today = moment();
				let date = today.startOf("day").toISOString();
				var item_id = await getSerialNo(res, TransactionModel, "TN|V", {
					user: req?.user?._id,
					type: "verify",
					createdAt: {
						$gte: date,
					},
				});
			} catch (error) {
				if (process.env.MY_ENV !== "production")
					console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			let nameType = "",
				resBuy,
				dataRes;

			if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("easyverify")) {
				nameType = "easyverify";
			}

			if (!nameType)
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						path: "biller",
						details: "No biller available for this service",
					},
				]);

			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: nameType, $options: "i" },
			});

			if (nameType === "easyverify") {
				try {
					resBuy = await axios.post(
						`http://vapi.easyverify.ng/api/rest/nin/verify`,
						{
							data: verify,
							searchType,
						},
						{
							headers: {
								"ORG-ID": `${
									tokenBiller?.secondApiKey || process.env.EASY_VERIFY_ORG_ID
								}`,
								"SECRET-KEY": `${
									tokenBiller?.apiKey || process.env.EASY_VERIFY_API_KEY
								}`,
							},
						}
					);
					dataRes = {
						code: resBuy?.data?.status ? 200 : 300,
						reference: item_id,
						msg: resBuy?.data?.message || "Verification successful",
					};
					if (process.env.MY_ENV !== "production")
						console.log(
							{ verify: resBuy?.data, mainData: resBuy?.data?.data },
							nameType
						);
					if (dataRes?.code?.toString() !== "200") {
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.name,
							provider: nameType,
							user: req?.user?._id,
							type: "verify",
							properties: {
								verify,
								searchType,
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
							reference: item_id,
							statusText: dataRes?.msg || "failed",
							description: `${verify} NIN verification of NGN ${factorPrice}`,
							code: dataRes?.code,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						});
						newTransactionFailed?.save();
						if (process.env.MY_ENV !== "production")
							console.log({ errorAPI: dataRes }, "verify", nameType);
						let er = dataRes?.msg;
						return ErrorResponse(
							res,
							400,
							er === "Server Error"
								? `Invalid NIN or phone number provided. Please enter the correct NIN or phone number and try again`
								: er,
							`verify-${nameType}`
						);
					}
				} catch (error) {
					let resErr = error?.response?.data;
					var newTransactionFailed = new TransactionModel({
						item_id,
						transactionType: findPlanId?.name,
						provider: nameType,
						user: req?.user?._id,
						type: "verify",
						properties: {
							verify,
							searchType,
							amount: factorPrice,
							resData: resErr,
							dataRes: {
								code: 300,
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
						code: 300,
						reference: item_id,
						statusText: resErr?.msg || resErr?.message || "failed",
						description: `${verify} NIN verification of NGN ${factorPrice}`,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
					});
					newTransactionFailed?.save();
					if (process.env.MY_ENV !== "production")
						console.log(
							{ errorAPI: resErr, error: error?.response },
							"verify",
							nameType
						);
					let er = resErr?.msg || resErr?.message || error?.message;
					return ErrorResponse(
						res,
						400,
						er === "Server Error"
							? `Invalid NIN or phone number provided. Please enter the correct NIN or phone number and try again`
							: er,
						`verify-${nameType}`
					);
				}
			}

			if (req?.userDomain === "live")
				if (!resBuy)
					return ErrorResponse(
						res,
						400,
						"Transaction could not be completed, please try again later",
						`verify-${nameType}`
					);

			var debitWallet =
				req?.userDomain === "test" ? wallet?.test_available : wallet?.available;

			var newTransaction = new TransactionModel({
				item_id,
				user: req?.user?._id,
				provider: nameType,
				type: "verify",
				properties: {
					verify,
					searchType,
					amount: factorPrice,
					resData: resBuy?.data,
					dataRes,
					result: resBuy?.data?.data,
				},
				amount: factorPrice,
				reference: dataRes?.reference || getUniquePasscode(10),
				statusText: dataRes?.msg || dataRes?.message || "success",
				description: `${verify} NIN verification verified successfully with a cost of NGN ${numberWithCommas(
					Number(factorPrice).toFixed(2)
				)}`,
				domain: req?.userDomain,
				channel: req?.userAuth,
				prevBalance: Number(debitWallet),
				balance: Number(debitWallet) - Number(factorPrice),
				transactionType: findPlanId?.name,
				code: dataRes?.code,
			});
			newTransaction?.save();

			try {
				let today = moment();
				let date = today.startOf("day").toISOString();
				var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
					user: req?.user?._id,
					title: "wallet",
					createdAt: {
						$gte: date,
					},
				});
			} catch (error) {
				if (process.env.MY_ENV !== "production")
					console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var newHistory = new WalletHistory({
				transaction: newTransaction?._id,
				user: req?.user?._id,
				prevBalance: debitWallet,
				balance: debitWallet - Number(factorPrice),
				amount: factorPrice,
				description: `${verify} NIN`,
				item_id: wallet_item_id,
				domain: req?.userDomain,
				channel: req?.userAuth,
				usage: "verify",
			});

			await newHistory?.save();

			// 		let settings = await SettingsModel.find(),
			// 			commission = 1;

			// 		if (settings?.length > 0) {
			// 			commission = settings?.[0]?.verifyCommission
			// 				? settings?.[0]?.verifyCommission
			// 				: 1;
			// 		}

			// 		var returnValue = (commission / 100) * Number(factorPrice);

			// 		try {
			// 			let today = moment();
			// let date = today.startOf("day").toISOString();
			// var commission_item_id = await getSerialNo(
			// 	res,
			// 	WalletHistory,
			// 	"WH|C",
			// 	{
			// 		user: req?.user?._id,
			// 		title: "commission",
			// 		createdAt: {
			// 								$gte: date,
			// 							},
			// 				}
			// 			);
			// 		} catch (error) {
			// if (process.env.MY_ENV!== "production")
			// 			console.log({ error: error.message });
			// 			return ErrorResponse(res, 400, error.message, "model");
			// 		}

			// 		var debitComm =
			// 			req?.userDomain === "test"
			// 				? wallet?.test_commission
			// 				: wallet?.commission;

			// 		var newHistory2 = new WalletHistory({
			// 			transaction: newTransaction?._id,
			// 			user: req?.user?._id,
			// 			prevBalance: Number(debitComm),
			// 			balance: Number(debitComm) + Number(returnValue),
			// 			usage: "verify",
			// 			title: "commission",
			// 			type: "credit",
			// 			description: `${name} verify`,
			// 			amount: returnValue,
			// 			item_id: commission_item_id,
			// 			domain: req?.userDomain,
			// 			channel: req?.userAuth,
			// 		});

			// 		await newHistory2?.save();
			let update =
				req?.userDomain === "test"
					? { $inc: { test_available: -Number(factorPrice) } }
					: { $inc: { available: -Number(factorPrice) } };
			await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);

			res.json({
				msg: `${verify} NIN verification verified successfully with a cost of NGN ${numberWithCommas(
					Number(factorPrice).toFixed(2)
				)}`,
				data:
					req?.userAuth === "api"
						? {
								...dataRes,
								reference: item_id,
								msg: newTransaction?.description,
								result: resBuy?.data?.data,
						  }
						: newTransaction,
			});
		} catch (error) {
			if (newHistory) {
				await WalletHistory.findByIdAndDelete(newHistory?._id);
				let update =
					req?.userDomain === "test"
						? { $inc: { test_available: Number(factorPrice) } }
						: { $inc: { available: Number(factorPrice) } };
				await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);
			}
			if (newTransaction)
				await TransactionModel.findByIdAndDelete(newTransaction?._id);
			if (process.env.MY_ENV !== "production") console.log(error.message);
			return res.status(500).json({
				error: [{ msg: `Server Error: ${error.message}`, path: "server" }],
			});
		}
	}
);

export default router;
