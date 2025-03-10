import express from "express";
import { UserActive, UserAuth } from "../Middlewares/Auth.js";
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
import SettingsModel from "../Models/SettingsModel.js";
import UseCaseModel from "../Models/UseCaseModel.js";

let router = express.Router();

router
	.route("/verify")
	.post(
		UserAuth,
		UserActive,
		[check("name", "Business name is required").notEmpty()],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty())
					return res.status(400).json({
						error: errors.array(),
					});
				var { name } = req?.body,
					usecase = await UseCaseModel.find();

				let productCheck = await ProductModel.findOne({
					name: { $regex: "biz", $options: "i" },
				});

				var findPlanId = await CategoryModel.findOne({
					product: productCheck?._id,
					categoryId: { $regex: "biz", $options: "i" },
				}).populate("biller");

				if (!findPlanId)
					return ErrorResponse(
						res,
						400,
						"Plan Id not found, kindly double check",
						"biz"
					);

				if (findPlanId?.enabler !== "enable")
					return ErrorResponse(
						res,
						400,
						"Service is not available at the moment, kindly check back later",
						"biz"
					);

				var wallet = await WalletModel.findOne({ user: req?.user?._id }),
					factorPrice = 100;

				if (usecase?.length > 0) {
					if (req?.user?.privilege === "reseller") {
						factorPrice = Number(usecase?.[0]?.bizReseller);
					} else {
						factorPrice = Number(usecase?.[0]?.bizUser);
					}
				}

				if (req?.userDomain === "test") {
					if (Number(factorPrice) >= Number(wallet?.test_available))
						return ErrorResponse(res, 400, "Insuffient wallet fund", "wallet");
				}

				if (req?.userDomain === "live") {
					if (Number(factorPrice) >= Number(wallet?.available))
						return ErrorResponse(res, 400, "Insuffient wallet fund", "wallet");
				}

				try {
					var item_id = await getSerialNo(res, TransactionModel, "TN|B", {
						user: req?.user?._id,
						type: "biz",
					});
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message);
				}

				let nameType = "",
					resBuy,
					dataRes;

				if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("mcd")) {
					nameType = "mcd";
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

				if (nameType === "mcd") {
					try {
						resBuy = await axios.post(
							`https://integration.mcd.5starcompany.com.ng/api/reseller/biz-verification`,
							{
								biz: name,
								ref: item_id,
							},
							{
								headers: {
									Authorization: `${
										tokenBiller?.apiKey
											? tokenBiller?.apiKey
											: process.env.MCD_KEY
									}`,
								},
							}
						);
						dataRes = {
							code:
								resBuy?.data?.success === 1
									? 200
									: resBuy?.data?.success === 3
									? 400
									: 300,
							reference: item_id,
							msg: resBuy?.data?.message,
						};
						console.log(
							{ data: resBuy?.data, mainData: resBuy?.data?.data },
							nameType
						);
					} catch (error) {
						let resErr = error.response?.data;
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.name,
							provider: nameType,
							user: req?.user?._id,
							type: "biz",
							properties: {
								name,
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
							reference: item_id,
							statusText: resErr?.msg ? resErr?.msg : "failed",
							description: `${name} Business verification of NGN ${factorPrice}`,
						});
						newTransactionFailed?.save();
						console.log({ errorAPI: resErr }, "biz", nameType);
						let er = resErr?.msg ? resErr?.msg : error?.message;
						return ErrorResponse(
							res,
							400,
							er === "Server Error"
								? "Service currently unavailable, try again later"
								: er,
							`biz-${nameType}`
						);
					}
				}

				if (req?.userDomain === "live")
					if (!resBuy)
						return ErrorResponse(
							res,
							400,
							"Transaction could not be completed, please try again later",
							`biz-${nameType}`
						);

				var debitWallet =
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available;

				var newTransaction = new TransactionModel({
					item_id,
					user: req?.user?._id,
					provider: nameType,
					type: "biz",
					properties: {
						name,
						amount: factorPrice,
						resData: resBuy?.data,
						dataRes,
						result: resBuy?.data?.data,
					},
					amount: factorPrice,
					reference: dataRes?.reference
						? dataRes?.reference
						: getUniquePasscode(10),
					statusText: dataRes?.msg ? dataRes?.msg : "success",
					description: `${name} Business verification verified successfully with a cost of NGN ${numberWithCommas(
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
					description: `${name} biz`,
					item_id: wallet_item_id,
					domain: req?.userDomain,
					channel: req?.userAuth,
					usage: "biz",
				});

				await newHistory?.save();

				let settings = await SettingsModel.find(),
					commission = 1;

				if (settings?.length > 0) {
					commission = settings?.[0]?.bizCommission
						? settings?.[0]?.bizCommission
						: 1;
				}

				var returnValue = (commission / 100) * Number(factorPrice);

				try {
					var commission_item_id = await getSerialNo(
						res,
						WalletHistory,
						"WH|C",
						{
							user: req?.user?._id,
							title: "commission",
						}
					);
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
					usage: "biz",
					title: "commission",
					type: "credit",
					description: `${name} biz`,
					amount: returnValue,
					item_id: commission_item_id,
					domain: req?.userDomain,
					channel: req?.userAuth,
				});

				await newHistory2?.save();
				let update =
					req?.userDomain === "test"
						? {
								test_available:
									Number(wallet?.test_available) - Number(factorPrice),
								test_commission:
									Number(wallet?.test_commission) + Number(returnValue),
						  }
						: {
								available: Number(wallet?.available) - Number(factorPrice),
								commission: Number(wallet?.commission) + Number(returnValue),
						  };
				await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);

				res.json({
					msg: `${name} Business verification verified successfully with a cost of NGN ${numberWithCommas(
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
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	);

router
	.route("/number-validation")
	.post(
		UserAuth,
		[check("phone", "Phone number is required").isMobilePhone("en-NG")],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty())
					return res.status(400).json({
						error: errors.array(),
					});
				var { phone } = req?.body;

				let nameType = "mcd",
					resBuy;

				let tokenBiller = await BillerModel.findOne({
						billerId: { $regex: nameType, $options: "i" },
					}),
					billerKey = tokenBiller?.secondApiKey || process.env.MCD_TOKEN;

				if (!billerKey)
					return ErrorResponse(
						res,
						400,
						"Request could not be completed at the moment, please try again later",
						nameType
					);

				if (nameType === "mcd") {
					try {
						resBuy = await axios.post(
							`https://reseller.mcd.5starcompany.com.ng/api/v1/validate`,
							// `https://resellertest.mcd.5starcompany.com.ng/api/v1/validate`,
							{
								service: "airtime",
								provider: "NG",
								number: phone,
							},
							{
								headers: {
									Authorization: `Bearer ${billerKey}`,
								},
							}
						);
						console.log(
							{ data: resBuy?.data, mainData: resBuy?.data?.data },
							nameType
						);
					} catch (error) {
						let resErr = error.response?.data;
						console.log({ errorAPI: resErr }, "number-validation", nameType);
						let er = resErr?.msg ? resErr?.msg : error?.message;
						return ErrorResponse(
							res,
							400,
							er === "Server Error"
								? "Service currently unavailable, try again later"
								: er,
							`validation-${nameType}`
						);
					}
				}

				if (req?.userDomain === "live")
					if (!resBuy)
						return ErrorResponse(
							res,
							400,
							"Validation could not be completed, please try again later",
							`validation-${nameType}`
						);

				res.json({
					msg: `Number validation validated successfully`,
					data: resBuy?.data?.data || resBuy?.data || resBuy,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	);

export default router;