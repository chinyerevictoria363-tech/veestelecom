import { isValidObjectId } from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import CategoryModel from "../Models/CategoryModel.js";
import EducationPlanModel from "../Models/EducationPlanModel.js";
import { validationResult } from "express-validator";
import { dataValidationControl } from "./UserController.js";
import ContentModel from "../Models/ContentModel.js";

export const createEducationPlan = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { type, price, resellerPrice, topuserPrice, category, image } =
			req.body;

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
			topuserPrice,
			category,
			image: savedData?.[0],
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

		res.json({
			msg: "Education plan successfully created",
			data: newEducation,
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

		let { price, enabler, resellerPrice, topuserPrice, image } = req.body,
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
				price: Number(price) ? Number(price) : Number(findThisIn?.price),
				resellerPrice: Number(resellerPrice)
					? Number(resellerPrice)
					: Number(findThisIn?.resellerPrice),
				topuserPrice: Number(topuserPrice)
					? Number(topuserPrice)
					: Number(findThisIn?.topuserPrice),
				enabler: enabler ? enabler : findThisIn?.enabler,
				image: !image?._id ? savedData?.[0] : findElectricity?.image,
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

		let getNew = await EducationPlanModel.findById(id);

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
			.select(
				req?.userAuth === "api"
					? "topuserPrice type price resellerPrice image"
					: ""
			);

		var returnedData = [];

		for (let d = 0; d < totalEducation.length; d++) {
			if (req?.userAuth === "api") {
				let datum = {
					price: totalEducation?.[d]?.resellerPrice,
					image: totalEducation?.[d]?.image,
					type: totalEducation?.[d]?.type,
				};
				returnedData?.push(datum);
			} else {
				returnedData?.push(totalEducation?.[d]);
			}
		}

		let sender = {
			msg: "Education plans successfully retrieved",
			data: returnedData,
		};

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
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { type, numberOfPins } = req?.body;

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
			_id: findType?._id,
		}).populate("biller");

		if (!findPlanId)
			return ErrorResponse(
				res,
				400,
				"Plan Id not found, kindly double check",
				"planId"
			);

		if (findPlanId?.enabler !== "enable")
			return ErrorResponse(
				res,
				400,
				"Service is not available at the moment, kindly check back later",
				"network"
			);

		if (Number(numberOfPins) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid numberOfPins, kindly double check",
				"numberOfPins"
			);

		try {
			var item_id = await getSerialNo(res, TransactionModel, "TN|ED", {
				user: req?.user?._id,
				type: "education",
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let nameType = "",
			resBuy,
			dataRes;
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

		var amount = findType?.price;

		if (
			req?.user?.privilege === "reseller" &&
			Number(findType?.resellerPrice) > 0
		)
			amount = Number(findType?.resellerPrice);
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
			factorPrice = Number(amount) * Number(numberOfPins);

		if (req?.userDomain === "test") {
			if (Number(factorPrice) >= Number(wallet?.test_available))
				return ErrorResponse(res, 400, "Insuffient wallet fund", "wallet");
		}

		if (req?.userDomain === "live") {
			if (Number(factorPrice) >= Number(wallet?.available))
				return ErrorResponse(res, 400, "Insuffient wallet fund", "wallet");
		}

		let update1 =
			req?.userDomain === "test"
				? {
						test_available: Number(wallet?.test_available) - Number(factorPrice),
				  }
				: {
						available: Number(wallet?.available) - Number(factorPrice),
				  };
		await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);

		if (req?.userDomain === "live") {
			if (["husmo"]?.includes(nameType)) {
				try {
					let product_id = 1;

					if (network === networkArr[1]) product_id = 4;
					if (network === networkArr[2]) product_id = 2;
					if (network === networkArr[3]) product_id = 3;
					resBuy = await axios.post(
						`https://husmodataapi.com/api/rechargepin/`,
						{
							network: product_id,
							numberOfPins: Number(numberOfPins),
							network_amount: Number(
								dataPin
									?.filter(
										item =>
											item?.network_name?.toUpperCase() ===
											network?.toUpperCase()
									)
									?.find?.(item => Number(item?.amount))?.id
							),
							name_on_card: name,
						},
						{
							headers: {
								Authorization: `Token ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.HUSMODATA_KEY
								}`,
							},
						}
					);
					console.log({ resBuy: resBuy?.data });

					let message = resBuy?.data?.api_response?.split(".");
					dataRes = {
						code:
							resBuy?.data?.Status?.toLowerCase() === "successful"
								? 200
								: resBuy?.data?.Status?.toLowerCase() === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.ident
							? resBuy?.data?.ident
							: resBuy?.data?.id,
						message: Array.isArray(message)
							? `${message[0]}`
							: resBuy?.data?.api_response
							? resBuy?.data?.api_response
							: resBuy?.data?.Status,
					};

					if (resBuy?.data?.Status?.toLowerCase() === "failed") {
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "education",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								network,
								network_amount: amount,
								numberOfPins,
								name_on_card: name,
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
							code: dataRes?.code,
							description: `${network} Airtime pin purchase of NGN ${factorPrice} for numberOfPins ${numberOfPins}`,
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
						console.log({ errorAPI: resBuy?.data }, "education", nameType);
						let er = resBuy?.data?.api_response;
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

					console.log({ education: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error.response?.data;
					if (["husmo"]?.includes(nameType)) {
						let message = resErr?.api_response?.split(".");
						dataRes = {
							code:
								resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
							reference: resErr?.data?.ident,
							message: Array.isArray(message)
								? `${message[0]}`
								: resErr?.api_response,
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
							network_amount: amount,
							numberOfPins,
							name_on_card: name,
							network,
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
								: dataRes?.code,
						description: `${network} Airtime pin purchase of NGN ${factorPrice} for  numberOfPins:${numberOfPins}`,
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
					console.log({ errorAPI: resErr }, "education", nameType);
					let er = resErr?.error
						? resErr?.error?.[0]
						: error?.message
						? error?.message
						: error;
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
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

		if (req?.userDomain === "live")
			if (!resBuy)
				return ErrorResponse(
					res,
					400,
					"Transaction could not be completed, please try again later",
					`education-${nameType}`
				);

		var debitWallet =
			req?.userDomain === "test" ? wallet?.test_available : wallet?.available;

		var newTransaction = new TransactionModel({
			item_id,
			user: req?.user?._id,
			provider: nameType,
			type: "education",
			deviceProperties: req?.deviceInfo,
			properties: {
				network_amount: amount,
				numberOfPins,
				name_on_card: name,
				network,
				amount: factorPrice,
				resData: resBuy?.data,
				dataRes,
				data_pin: resBuy?.data?.data_pin,
			},
			amount: factorPrice,
			reference: dataRes?.reference
				? dataRes?.reference
				: getUniquePasscode(10),
			statusText: dataRes?.msg ? dataRes?.msg : "success",
			description: `${network} Airtime pin purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for numberOfPins: ${numberOfPins}`,
			domain: req?.userDomain,
			channel: req?.userAuth,
			prevBalance: Number(debitWallet),
			balance: Number(debitWallet) - Number(factorPrice),
			transactionType: findPlanId?.categoryId,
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
			description: `${network} airtime pin purchase`,
			item_id: wallet_item_id,
			domain: req?.userDomain,
			channel: req?.userAuth,
			deviceProperties: req?.deviceInfo,
			usage: "education",
		});

		await newHistory?.save();

		// let settings = await SettingsModel.find(),
		// 	commission = 1;

		// if (settings?.length > 0) {
		// 	if (network?.toLowerCase()?.includes("mtn"))
		// 		commission = settings?.[0]?.mtnCommission;
		// 	if (network?.toLowerCase()?.includes("glo"))
		// 		commission = settings?.[0]?.gloCommission;
		// 	if (network?.toLowerCase()?.includes("airtel"))
		// 		commission = settings?.[0]?.airtelCommission;
		// 	if (network?.toLowerCase()?.includes("9mobile"))
		// 		commission = settings?.[0]?.mobile9Commission;
		// }

		// var returnValue = (Number(commission) / 100) * Number(factorPrice);

		// try {
		// 	var commission_item_id = await getSerialNo(res, WalletHistory, "WH|C", {
		// 		user: req?.user?._id,
		// 		title: "commission",
		// 	});
		// } catch (error) {
		// 	console.log({ error: error.message });
		// 	return ErrorResponse(res, 400, error.message, "model");
		// }

		// var debitComm =
		// 	req?.userDomain === "test" ? wallet?.test_commission : wallet?.commission;

		// var newHistory2 = new WalletHistory({
		// 	transaction: newTransaction?._id,
		// 	user: req?.user?._id,
		// 	prevBalance: Number(debitComm),
		// 	balance: Number(debitComm) + Number(returnValue),
		// 	usage: "airtime",
		// 	title: "commission",
		// 	type: "credit",
		// 	description: "airtime purchase",
		// 	amount: returnValue,
		// 	item_id: commission_item_id,
		// 	domain: req?.userDomain,
		// 	deviceProperties: req?.deviceInfo,
		// 	channel: req?.userAuth,
		// });

		// await newHistory2?.save();
		// let update =
		// 	req?.userDomain === "test"
		// 		? {
		// 				test_commission:
		// 					Number(wallet?.test_commission) + Number(returnValue),
		// 		  }
		// 		: {
		// 				commission: Number(wallet?.commission) + Number(returnValue),
		// 		  };
		// await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);

		res.json({
			msg: `${network} Airtime purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for numberOfPins: ${numberOfPins} successful`,
			data:
				req?.userAuth === "api"
					? {
							...dataRes,
							data_pin: resBuy?.data?.data_pin,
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
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};
