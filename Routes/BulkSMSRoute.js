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
import SettingsModel from "../Models/SettingsModel.js";
import moment from "moment";

let router = express.Router();
router
	.route("/send")
	.post(
		UserAuth,
		UserActive,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("message", "SMS Message is required").notEmpty(),
			check("recipient", "SMS Recipient is required").notEmpty(),
		],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty())
					return res.status(400).json({
						error: errors.array(),
					});
				var { recipient, message } = req?.body,
					settings = await SettingsModel.find();

				let productCheck = await ProductModel.findOne({
					name: { $regex: "bulk sms", $options: "i" },
				});

				var findPlanId = await CategoryModel.findOne({
					product: productCheck?._id,
					categoryId: { $regex: "bulk_sms", $options: "i" },
				}).populate("biller");

				if (!findPlanId)
					return ErrorResponse(
						res,
						400,
						"Plan Id not found, kindly double check",
						"verify"
					);

				if (findPlanId?.enabler !== "enable")
					return ErrorResponse(
						res,
						400,
						"Service is not available at the moment, kindly check back later",
						"verify"
					);

				var wallet = await WalletModel.findOne({ user: req?.user?._id }),
					factorPrice = 4,
					defaultPrice;

				if (settings?.length > 0) {
					defaultPrice = Number(settings?.[0]?.bulkSMSCharge || 4);
				}

				let findLength = recipient?.split(",");

				if (findLength?.every(it => it?.trim()?.length !== 13))
					return ErrorResponse(
						res,
						400,
						"Please check your recipient again",
						"recipient"
					);

				factorPrice = findLength?.length * defaultPrice;
				console.log({
					findLength,
					factorPrice,
					length: findLength?.some(it => it?.trim()?.length !== 14),
				});

				// return res.json({ msg: "Weldone" });
				if (req?.userDomain === "test") {
					if (Number(factorPrice) >= Number(wallet?.test_available))
						return ErrorResponse(
							res,
							400,
							"Insufficient wallet fund",
							"wallet"
						);
				}

				if (req?.userDomain === "live") {
					if (Number(factorPrice) >= Number(wallet?.available))
						return ErrorResponse(
							res,
							400,
							"Insufficient wallet fund",
							"wallet"
						);
				}

				try {
					let today = moment();
					let date = today.startOf("day").toISOString();
					var item_id = await getSerialNo(res, TransactionModel, "TN|BS", {
						user: req?.user?._id,
						type: "bulk_sms",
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
					dataRes;

				if (
					findPlanId?.biller?.billerId?.toLowerCase()?.includes("consultsms")
				) {
					nameType = "consultsms";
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

				if (nameType === "consultsms") {
					try {
						resBuy = await axios.get(
							`https://dconsultsms.com/api/v1/http.php?api_key=${
								tokenBiller?.apiKey || process.env.CONSULTSMS_API_KEY
							}&recipient=${findLength
								?.map(it => it?.trim())
								?.toString()}&message=${message}&sender=${
								tokenBiller?.secondApiKey || process.env.CONSULTSMS_SENDER_ID
							}&route=3`
						);
						dataRes = {
							code: resBuy?.data?.startsWith("OK") ? 200 : 300,
							reference: item_id,
							msg: resBuy?.data?.startsWith("OK")
								? "Bulk SMS sent successfully"
								: "SMS Could not be sent at the moment, do try again later",
						};
						console.log(
							{ bulk_sms: resBuy?.data, mainData: resBuy?.data?.data },
							nameType
						);
						if (dataRes?.code?.toString() !== "200") {
							var newTransactionFailed = new TransactionModel({
								item_id,
								transactionType: findPlanId?.name,
								provider: nameType,
								user: req?.user?._id,
								type: "bulk_sms",
								properties: {
									message,
									recipient,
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
								description: `BUlk SMS of NGN ${factorPrice}`,
								code: dataRes?.code,
							});
							newTransactionFailed?.save();
							console.log({ errorAPI: dataRes }, "bulk_sms", nameType);
							let er = dataRes?.msg;
							return ErrorResponse(
								res,
								400,
								er === "Server Error"
									? "Service currently unavailable, try again later"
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
							type: "bulk_sms",
							properties: {
								message,
								recipient,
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
							description: `Bulk SMS of ${factorPrice}`,
						});
						newTransactionFailed?.save();
						console.log(
							{ errorAPI: resErr, error: error?.response },
							"bulk_sms",
							nameType
						);
						let er = resErr?.msg || resErr?.message || error?.message;
						return ErrorResponse(
							res,
							400,
							er === "Server Error"
								? "Service currently unavailable, try again later"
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
							`bulk_sms-${nameType}`
						);

				var debitWallet =
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available;

				var newTransaction = new TransactionModel({
					item_id,
					user: req?.user?._id,
					provider: nameType,
					type: "bulk_sms",
					properties: {
						message,
						recipient,
						amount: factorPrice,
						resData: resBuy?.data,
						dataRes,
						result: resBuy?.data?.data,
					},
					amount: factorPrice,
					reference: dataRes?.reference || getUniquePasscode(10),
					statusText: dataRes?.msg || dataRes?.message || "success",
					description: `Bulk SMS sent successfully with a cost of NGN ${numberWithCommas(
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
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message);
				}

				var newHistory = new WalletHistory({
					transaction: newTransaction?._id,
					user: req?.user?._id,
					prevBalance: debitWallet,
					balance: debitWallet - Number(factorPrice),
					amount: factorPrice,
					description: `Bulk SMS`,
					item_id: wallet_item_id,
					domain: req?.userDomain,
					channel: req?.userAuth,
					usage: "bulk_sms",
				});

				await newHistory?.save();

				let update =
					req?.userDomain === "test"
						? {
								test_available:
									Number(wallet?.test_available) - Number(factorPrice),
								// test_commission:
								// 	Number(wallet?.test_commission) + Number(returnValue),
						  }
						: {
								available: Number(wallet?.available) - Number(factorPrice),
								// commission: Number(wallet?.commission) + Number(returnValue),
						  };
				await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);

				res.json({
					msg: `Bulk SMS sent successfully with a cost of NGN ${numberWithCommas(
						Number(factorPrice).toFixed(2)
					)}`,
					data:
						req?.userAuth === "api"
							? {
									...dataRes,
									reference: item_id,
									msg: newTransaction?.description,
									message: newTransaction?.description,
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
									// test_commission:
									// 	Number(wallet?.test_commission) - Number(returnValue),
							  }
							: {
									available: Number(wallet?.available) - Number(factorPrice),
									// commission: Number(wallet?.commission) + Number(returnValue),
							  };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);
				}
				if (newTransaction)
					await TransactionModel.findByIdAndDelete(newTransaction?._id);
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, path: "server" }],
				});
			}
		}
	);

export default router;
