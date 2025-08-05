import axios from "axios";
import { validationResult } from "express-validator";
import { isValidObjectId } from "../Middlewares/Auth.js";
import {
	ErrorResponse,
	getUniquePasscode,
	numberWithCommas,
} from "../Middlewares/ClassExports.cjs";
import BillerModel from "../Models/BillerModel.js";
import CategoryModel from "../Models/CategoryModel.js";
import ContentModel from "../Models/ContentModel.js";
import ElectricityModel from "../Models/ElectricityModel.js";
import TransactionModel from "../Models/TransactionModel.js";
import WalletModel from "../Models/WalletModel.js";
import { dataValidationControl } from "./UserController.js";
import { getSerialNo } from "./DataController.js";
import WalletHistory from "../Models/WalletHistory.js";
import SettingsModel from "../Models/SettingsModel.js";
import ActivityModel from "../Models/ActivityModel.js";
import UseCaseModel from "../Models/UseCaseModel.js";
import ReferralModel from "../Models/ReferralModel.js";
import bcrypt from "bcryptjs";
import { client } from "../Server.js";
import moment from "moment";
import PendingTransactionModel from "../Models/PendingTransactionModel.js";
import { DeleteData } from "./AirtimeController.js";
import BlacklistModel from "../Models/BlacklistModel.js";
import EnvAlt from "../Models/EnvAlt.js";

let currentUsers = [];

export const buyElectricity = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();

		if (req?.user?.privilege !== "superadmin")
			if (usecase?.[0]?.electricity !== "enable")
				return ErrorResponse(
					res,
					400,
					"This service is currently not available, please try again later",
					"electricity"
				);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var {
			type,
			disco,
			phoneNumber,
			amount,
			meterNo,
			pin,
			apiRefId,
			callbackUrl,
		} = req?.body;

		let typeArr = ["PREPAID", "POSTPAID"],
			errArr = [];

		if (type) type = type?.toUpperCase();
		if (disco) disco = disco?.toUpperCase();

		if (!typeArr?.includes(type))
			errArr?.push({
				msg: "Invalid meter type",
				param: "type",
				suggesstions: typeArr,
			});

		var findDiscoId = await ElectricityModel.findOne({
			disco: disco?.toUpperCase(),
		});

		if (!findDiscoId)
			errArr?.push({
				msg: "Disco not found, kindly double check",
				param: "disco",
			});

		if (findDiscoId) {
			if (req?.user?.privilege !== "superadmin")
				if (findDiscoId?.enabler !== "enable")
					errArr?.push({
						msg: "Service is not available at the moment, kindly check back later",
						param: "disco",
					});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, "", "", errArr);

		var findPlanId = await CategoryModel.findById(
			findDiscoId?.category
		).populate("biller");

		if (!findPlanId)
			return ErrorResponse(
				res,
				400,
				"Disco category not found, kindly double check",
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
			reference: meterNo,
			type: "meterNo",
		});

		if (findRef)
			return ErrorResponse(
				res,
				400,
				"You cannot buy this product; please contact support for assistance.",
				"reference"
			);

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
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
				type: "electricity",
				createdAt: {
					$gte: dateInit,
				},
				channel: req?.userAuth,
			};
			if (req?.userAuth === "api") {
				checker = {
					...checker,
					"properties.meterNo": meterNo?.split(" ")?.join(""),
					"properties.disco": disco,
					"properties.amount": amount,
					"properties.type": type,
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

		let nameType = "",
			resBuy,
			dataRes;
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("ringo")) {
			nameType = "ringo";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("rpi")) {
			nameType = "rpi";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("chosen")) {
			nameType = "chosen";
		}
		// if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("uzobest")) {
		// 	nameType = "uzobest";
		// }
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("honourworld")) {
			nameType = "honourworld";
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
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("kemtech")) {
			nameType = "kemtech";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("moavoxpay")) {
			nameType = "moavoxpay";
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
				"salompay",
				"wapay",
				"pearstelecom",
				"sirpdata",
				"fordlink",
				"mercyfound",
			]?.includes(findPlanId?.biller?.billerId?.toLowerCase())
		) {
			nameType = findPlanId?.biller?.billerId?.toLowerCase();
		}
		// if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("clubkonnect")) {
		// 	nameType = "clubkonnect";
		// }
		// nameType = "ringo";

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
				type: "electricity",
				deviceProperties: req?.deviceInfo,
				properties: {
					disco,
					type,
					meterNo,
					phoneNumber,
					amount: amount,
				},
				amount: amount,
				description: `${type} ${findDiscoId?.disco} electricity purchase of NGN ${amount} for ${meterNo}`,
				domain: req?.userDomain,
				channel: req?.userAuth,
				prevBalance: Number(200),
				balance: Number(200) - Number(100),
				transactionType: findPlanId?.categoryId,
				reference: getUniquePasscode(10),
			});
			newPendingTransaction?.save();
		}

		var wallet = await WalletModel.findOne({ user: req?.user?._id }),
			factorPrice = Number(amount);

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

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});

		if (req?.userDomain === "test") {
			if (Number(factorPrice) > Number(wallet?.test_available))
				return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
		}

		if (req?.userDomain === "live") {
			if (Number(factorPrice) > Number(wallet?.available))
				return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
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
		if (nameType === "salompay") {
			try {
				var resp = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/biller/salompay/balance`,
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
								: "Insufficient fund on salompay account",
					},
				]);
		}

		let wapayToken;
		if (nameType === "wapay") {
			try {
				var resp = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/biller/wapay/balance`,
					{
						headers: {
							"Authorization": req.header("Authorization"),
							"InApp": req?.header("Authorization"),
							"frontend-source": req?.header("frontend-source"),
						},
					}
				);
				// console.log({ resp: resp?.data });

				wapayToken = resp?.data?.data || resp?.data;
			} catch (error) {
				console.log({ error });
			}

			if (Number(wapayToken?.balance) < Number(factorPrice))
				return ErrorResponse(res, 400, null, null, [
					{
						msg: "Service is not available at the moment, kindly check back later",
						param: "biller",
						details:
							req?.userAuth === "api"
								? ""
								: "Insufficient fund on wapay account",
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

		let msOrgReq;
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
				let respMS = await axios.post(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/electricity/validate`,
					{
						disco,
						meterNo,
						type,
					},
					{
						headers: {
							"Authorization": req.header("Authorization"),
							"InApp": req?.header("Authorization"),
							"frontend-source": req?.header("frontend-source"),
						},
					}
				);

				msOrgReq = respMS?.data?.data?.content || respMS?.data?.content;
				// console.log({ resp: respMS?.data, msOrgReq });
			} catch (error) {
				let err = error?.response?.data?.error;
				console.log({ error: err });
				if (err && Array.isArray(err)) {
					return ErrorResponse(
						res,
						400,
						err?.[0]?.msg || err?.[0]?.message,
						"validate"
					);
				}
			}
		}

		// return ErrorResponse(res, 400, "Stay there", "test");

		let today = moment(moment().subtract(24, "hours"));
		let date = today.toISOString();

		try {
			var item_id = await getSerialNo(res, TransactionModel, "TN|E", {
				user: req?.user?._id,
				type: "electricity",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		var debitWallet =
			req?.userDomain === "test" ? wallet?.test_available : wallet?.available;

		let update1 =
			req?.userDomain === "test"
				? { $inc: { test_available: -Number(factorPrice) } }
				: { $inc: { available: -Number(factorPrice) } };

		await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);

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
				let MeterType = "Prepaid";

				if (type === typeArr[1]) MeterType = "Postpaid";
				// let MeterType = 1;

				// if (type === typeArr[1]) MeterType = 2;
				let serviceID = 7;
				if (["gladtidingsdata"]?.includes(nameType)) serviceID = 19;

				if (disco?.toLowerCase()?.includes("ikedc")) {
					serviceID = 1;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 18;
				}
				if (disco?.toLowerCase()?.includes("ekedc")) {
					serviceID = 2;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 20;
				}
				if (disco?.toUpperCase()?.includes("KEDCO")) {
					serviceID = 4;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 23;
				}
				if (disco?.toUpperCase()?.includes("PHED")) {
					serviceID = 6;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 21;
				}
				if (disco?.toUpperCase()?.includes("JEC")) {
					serviceID = 9;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 24;
				}
				if (disco?.toUpperCase()?.includes("KAEDCO")) {
					serviceID = 8;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 22;
				}
				if (disco?.toUpperCase()?.includes("AEDC")) {
					serviceID = 3;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 25;
				}
				if (disco?.toUpperCase()?.includes("EEDC")) {
					serviceID = 5;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 26;
				}
				if (disco?.toUpperCase()?.includes("YOLA")) {
					serviceID = 11;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 28;
				}
				if (disco?.toUpperCase()?.includes("BEDC")) {
					serviceID = 10;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 29;
				}
				if (disco?.toUpperCase()?.includes("IBEDC")) {
					serviceID = 7;
					if (["gladtidingsdata"]?.includes(nameType)) serviceID = 19;
				}
				try {
					let eleData = {
						disco_name: serviceID,
						MeterType,
						meter_number: meterNo,
						amount,
						Customer_Phone: phoneNumber,
					};
					if (msOrgReq) {
						if (msOrgReq?.Customer_Name)
							eleData.customer_name = msOrgReq?.Customer_Name;
						if (msOrgReq?.Address) eleData.customer_address = msOrgReq?.Address;
					}
					console.log({
						disco_name: serviceID,
						disco,
						eleData,
					});
					resBuy = await axios.post(
						nameType === "chosen"
							? `https://thechosendata.com/api/billpayment/`
							: nameType === "husmo"
							? `https://husmodataapi.com/api/billpayment/`
							: nameType === "datastation"
							? `${
									envAlt?.datastationUrl ||
									process.env.DATASTATION_URL ||
									"https://datastation.com.ng"
							  }/api/billpayment/`
							: nameType === "datamesolution"
							? `https://datamesolution.com/api/billpayment/`
							: nameType === "kvdata"
							? `https://kvdata.net/api/billpayment/`
							: nameType === "gladtidingsdata"
							? `https://gladtidingsdata.com/api/billpayment/`
							: nameType === "geodnatechsub"
							? `https://geodnatechsub.com/api/billpayment/`
							: nameType === "bello-ventures"
							? `https://bello-ventures.com/api/billpayment/`
							: nameType === "fordlink"
							? `https://fordlink.net/api/billpayment/`
							: nameType === "uzobestgsm"
							? `https://uzobestgsm.com/api/billpayment/`
							: nameType === "rossytechs"
							? `https://rossytechs.com/api/billpayment/`
							: nameType === "maskawasub"
							? `https://maskawasub.com/api/billpayment/`
							: `https://www.rpidatang.com/api/billpayment/`,
						eleData,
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
							electricity: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
						},
						nameType
					);
				} catch (error) {
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };

					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);
					let resErr = error.response?.data;
					console.log({ errorAPI: resErr }, "electricity", nameType);

					let message = resErr?.api_response?.split(". ");
					let er = resErr?.error ? resErr?.error?.[0] : "";
					if (Array.isArray(resErr)) {
					} else if (typeof resErr === "object") {
						let obj = Object.keys(resErr),
							firstErr = resErr?.[obj?.[0]];
						// console.log({ er, firstErr, obj });
						if (firstErr)
							if (Array.isArray(firstErr)) {
								er = firstErr?.[0];
							} else if (typeof firstErr === "object") {
							}
					}
					// console.log({ er });

					dataRes = {
						code: resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
						reference: resErr?.data?.ident,
						message: er
							? er
							: Array?.isArray(message)
							? message?.[0] || message?.toString()
							: resErr?.api_response || resErr?.data?.Status || "failed",
					};

					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "electricity",
						transactionType: findPlanId?.categoryId,
						deviceProperties: req?.deviceInfo,
						properties: {
							disco,
							type,
							meterNo,
							phoneNumber,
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
						description: `${type} ${disco} electricity purchase of NGN ${amount} for ${meterNo}`,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();
					let thisEr = dataRes?.message;
					// console.log({ er, dataRes, thisEr });

					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
						reference: item_id,
						error: [
							{
								param: `electricity-${nameType}`,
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
				}
			}

			if (nameType === "clubkonnect") {
				let tokenBiller = await BillerModel.findOne({
					billerId: { $regex: "clubkonnect", $options: "i" },
				});
				let MeterType = "01";

				if (type === typeArr[1]) MeterType = "02";
				let serviceID = "07";
				if (disco?.toLowerCase()?.includes("ikedc")) {
					serviceID = "02";
				}
				if (disco?.toLowerCase()?.includes("ekedc")) {
					serviceID = "01";
				}
				if (disco?.toUpperCase()?.includes("KEDCO")) {
					serviceID = "04";
				}
				if (disco?.toUpperCase()?.includes("PHED")) {
					serviceID = "05";
				}
				if (disco?.toUpperCase()?.includes("JEC")) {
					serviceID = "06";
				}
				if (disco?.toUpperCase()?.includes("KAEDCO")) {
					serviceID = "08";
				}
				if (disco?.toUpperCase()?.includes("AEDC")) {
					serviceID = "03";
				}
				if (disco?.toUpperCase()?.includes("EEDC")) {
					serviceID = "09";
				}
				if (disco?.toUpperCase()?.includes("YOLA")) {
					serviceID = "11";
				}
				if (disco?.toUpperCase()?.includes("BEDC")) {
					serviceID = "10";
				}
				if (disco?.toUpperCase()?.includes("IBEDC")) {
					serviceID = "07";
				}
				try {
					let url = `https://www.nellobytesystems.com/APIElectricityV1.asp?UserID=${
						tokenBiller?.apiKey || process.env.CLUBKONNECT_USERID
					}&APIKey=${
						tokenBiller?.secondApiKey || process.env.CLUBKONNECT_API_KEY
					}&ElectricCompany=${serviceID}&MeterType=${MeterType}&MeterNo=${meterNo}&Amount=${amount}&PhoneNo=${phoneNumber}${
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
						reference: data?.orderid || data?.transactionid,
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
							type: "electricity",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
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
							description: `${type} ${disco} electricity purchase of NGN ${amount} for ${meterNo}`,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "electricity", nameType);
						let er = resBuy?.data?.status;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `electricity-${nameType}`,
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
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code: resErr
										? resErr?.status === "ORDER_RECEIVED"
											? 400
											: 300
										: 300,
									reference: resErr?.orderid || resErr?.transactionid,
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
							description: `${type} ${disco} electricity purchase of NGN ${amount} for ${meterNo}`,
							provider: nameType,
							code: resErr ? (resErr?.code === 424 ? 300 : 400) : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "electricity", nameType);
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
									param: `electricity-${nameType}`,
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
							reference: resErr?.orderid || resErr?.transactionid,
						};
						resBuy = error?.response;
					}
				}
			}

			if (nameType === "frankeyconnect") {
				let MeterType = "prepaid";

				if (type === typeArr[1]) MeterType = "postpaid";
				let serviceID = 6;
				if (disco?.toLowerCase()?.includes("ikedc")) {
					serviceID = 1;
				}
				if (disco?.toLowerCase()?.includes("ekedc")) {
					serviceID = 2;
				}
				if (disco?.toUpperCase()?.includes("KEDCO")) {
					serviceID = 3;
				}
				if (disco?.toUpperCase()?.includes("PHED")) {
					serviceID = 4;
				}
				if (disco?.toUpperCase()?.includes("JEC")) {
					serviceID = 5;
				}
				if (disco?.toUpperCase()?.includes("KAEDCO")) {
					serviceID = 7;
				}
				if (disco?.toUpperCase()?.includes("AEDC")) {
					serviceID = 8;
				}
				if (disco?.toUpperCase()?.includes("EEDC")) {
					serviceID = 9;
				}
				if (disco?.toUpperCase()?.includes("YOLA")) {
					serviceID = 11;
				}
				if (disco?.toUpperCase()?.includes("BEDC")) {
					serviceID = 10;
				}
				if (disco?.toUpperCase()?.includes("IBEDC")) {
					serviceID = 6;
				}
				if (disco?.toUpperCase()?.includes("ABA")) {
					serviceID = 12;
				}
				try {
					resBuy = await axios.post(
						`https://frankeyconnect.com/api/bill`,
						{
							"disco": serviceID,
							"meter_number": meterNo,
							"meter_type": MeterType,
							amount,
							"request-id": item_id,
							"bypass": true,
							"phone": phoneNumber,
						},
						{
							headers: {
								AuthorizationToken: `Token ${frankeyconnectToken}`,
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
					console.log({ electricity: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "fail" || !resBuy?.data?.status) {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resBuy?.data?.reference_no
								? resBuy?.data?.reference_no
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: dataRes?.code ? dataRes?.code : 300,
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
						console.log({ errorAPI: resBuy?.data }, "electricity", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resErr?.reference
								? resErr?.reference
								: getUniquePasscode(10),
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: resErr?.status === "fail" ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "electricity", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
							reference: resErr?.reference_no,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"electricity side"
						);
					}
				}
			}

			if (["pearstelecom", "legitdataway"]?.includes(nameType)) {
				let MeterType = "prepaid";

				if (type === typeArr[1]) MeterType = "postpaid";
				let serviceID = 6;
				if (disco?.toLowerCase()?.includes("ikedc")) {
					serviceID = 1;
				}
				if (disco?.toLowerCase()?.includes("ekedc")) {
					serviceID = 2;
				}
				if (disco?.toUpperCase()?.includes("KEDCO")) {
					serviceID = 3;
				}
				if (disco?.toUpperCase()?.includes("PHED")) {
					serviceID = 4;
				}
				if (disco?.toUpperCase()?.includes("JEC")) {
					serviceID = 5;
				}
				if (disco?.toUpperCase()?.includes("KAEDCO")) {
					serviceID = 7;
				}
				if (disco?.toUpperCase()?.includes("AEDC")) {
					serviceID = 8;
				}
				if (disco?.toUpperCase()?.includes("EEDC")) {
					serviceID = 10;
				}
				if (disco?.toUpperCase()?.includes("YOLA")) {
					serviceID = 11;
				}
				if (disco?.toUpperCase()?.includes("BEDC")) {
					serviceID = 9;
				}
				if (disco?.toUpperCase()?.includes("IBEDC")) {
					serviceID = 6;
				}
				if (disco?.toUpperCase()?.includes("ABA")) {
					serviceID = 12;
				}
				try {
					resBuy = await axios.post(
						nameType === "pearstelecom"
							? `https://pearstelecoms.com/api/bill`
							: `https://legitdataway.com/api/bill`,
						{
							"disco": serviceID,
							"meter_number": meterNo,
							"meter_type": MeterType,
							amount,
							"request-id": item_id,
							"bypass": false,
							"phone": phoneNumber,
						},
						{
							headers: {
								AuthorizationToken: `Token ${legitdatawayToken?.AccessToken}`,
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
						reference: resBuy?.data?.reference_no || item_id,
						msg: resBuy?.data?.message || resBuy?.data?.response,
					};
					console.log({ electricity: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "fail" || !resBuy?.data?.status) {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resBuy?.data?.reference_no
								? resBuy?.data?.reference_no
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: dataRes?.code ? dataRes?.code : 300,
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
						console.log({ errorAPI: resBuy?.data }, "electricity", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resErr?.reference
								? resErr?.reference
								: getUniquePasscode(10),
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: resErr?.status === "fail" ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "electricity", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
							reference: resErr?.reference_no,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"electricity side"
						);
					}
				}
			}

			if (["wapay", "salompay"]?.includes(nameType)) {
				let MeterType = "prepaid";

				if (type === typeArr[1]) MeterType = "postpaid";
				let serviceID = 12;
				if (disco?.toLowerCase()?.includes("ikedc")) {
					serviceID = 1;
				}
				if (disco?.toLowerCase()?.includes("ekedc")) {
					serviceID = 2;
				}
				if (disco?.toUpperCase()?.includes("KEDCO")) {
					serviceID = 3;
				}
				if (disco?.toUpperCase()?.includes("PHED")) {
					serviceID = 6;
				}
				if (disco?.toUpperCase()?.includes("JEC")) {
					serviceID = 9;
				}
				if (disco?.toUpperCase()?.includes("KAEDCO")) {
					serviceID = 8;
				}
				if (disco?.toUpperCase()?.includes("AEDC")) {
					serviceID = 13;
				}
				if (disco?.toUpperCase()?.includes("EEDC")) {
					serviceID = 5;
				}
				if (disco?.toUpperCase()?.includes("YOLA")) {
					serviceID = 11;
				}
				if (disco?.toUpperCase()?.includes("BEDC")) {
					serviceID = 10;
				}
				if (disco?.toUpperCase()?.includes("IBEDC")) {
					serviceID = 12;
				}
				if (disco?.toUpperCase()?.includes("ABA")) {
					serviceID = 14;
				}
				try {
					resBuy = await axios.post(
						nameType === "wapay"
							? "https://wapay.com.ng/api/electricity/"
							: `https://get.salompay.com/api/v1/electricity/`,
						{
							provider: serviceID,
							meternumber: meterNo,
							metertype: MeterType,
							amount,
							ref: item_id,
							phone: phoneNumber,
						},
						{
							headers: {
								AuthorizationToken: `Token ${tokenBiller?.apiKey}`,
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
						msg: resBuy?.data?.message || resBuy?.data?.response,
					};
					console.log({ electricity: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "fail" || !resBuy?.data?.status) {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resBuy?.data?.reference_no
								? resBuy?.data?.reference_no
								: item_id,
							statusText:
								dataRes?.msg ||
								resBuy?.data?.msg ||
								resBuy?.data?.message ||
								"failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: dataRes?.code ? dataRes?.code : 300,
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
						console.log({ errorAPI: resBuy?.data }, "electricity", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resErr?.reference
								? resErr?.reference
								: getUniquePasscode(10),
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: resErr?.status === "fail" ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "electricity", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
							reference: resErr?.reference_no,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"electricity side"
						);
					}
				}
			}
			if (["sirpdata"]?.includes(nameType)) {
				let MeterType = "prepaid";

				if (type === typeArr[1]) MeterType = "postpaid";
				let serviceID = `${disco?.toLowerCase()}_${MeterType}_custom`;

				try {
					resBuy = await axios.post(
						`https://sirpdata.com/api/electricity`,
						{
							discoId: serviceID,
							meterNo,
							amount,
							ref: item_id,
						},
						{
							headers: {
								Authentication: `Token ${tokenBiller?.apiKey}`,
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
						msg:
							resBuy?.data?.description?.errorResponse ||
							resBuy?.data?.description?.narration,
					};
					console.log({ electricity: resBuy?.data }, nameType);

					if (dataRes?.code === 300) {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
								dataRes?.msg ||
								resBuy?.data?.description?.errorResponse ||
								resBuy?.data?.message ||
								"failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: dataRes?.code || 300,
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
						console.log({ errorAPI: resBuy?.data }, "electricity", nameType);
						let er = newTransactionFailed?.statusText;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
					if (resErr?.code?.toString()?.startsWith("4")) {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resErr?.description?.ourRef || item_id,
							statusText: resErr?.description?.errorResponse || "failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: resErr?.code?.toString()?.startsWith("4") ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "electricity", nameType);
						let er = newTransactionFailed?.statusText || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
							"electricity side"
						);
					}
				}
			}

			if (nameType === "easyaccess") {
				let MeterType = "01";

				if (type === typeArr[1]) MeterType = "02";
				let serviceID = "06";
				if (disco?.toLowerCase()?.includes("ikedc")) {
					serviceID = "02";
				}
				if (disco?.toLowerCase()?.includes("ekedc")) {
					serviceID = "01";
				}
				if (disco?.toUpperCase()?.includes("KEDCO")) {
					serviceID = "07";
				}
				if (disco?.toUpperCase()?.includes("PHED")) {
					serviceID = "03";
				}
				if (disco?.toUpperCase()?.includes("JEC")) {
					serviceID = "08";
				}
				if (disco?.toUpperCase()?.includes("KAEDCO")) {
					serviceID = "04";
				}
				if (disco?.toUpperCase()?.includes("AEDC")) {
					serviceID = "05";
				}
				if (disco?.toUpperCase()?.includes("EEDC")) {
					serviceID = "09";
				}
				if (disco?.toUpperCase()?.includes("YOLA")) {
					serviceID = "12";
				}
				if (disco?.toUpperCase()?.includes("BEDC")) {
					serviceID = "10";
				}
				if (disco?.toUpperCase()?.includes("IBEDC")) {
					serviceID = "07";
				}
				if (disco?.toUpperCase()?.includes("ABA")) {
					serviceID = "11";
				}
				try {
					resBuy = await axios.post(
						`https://easyaccess.com.ng/api/payelectricity.php`,
						{
							company: serviceID,
							meterno: meterNo,
							metertype: MeterType,
							amount,
							client_reference: item_id,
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
					console.log({ electricity: resBuy?.data }, nameType);

					if (resBuy?.data?.success?.includes("false")) {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resBuy?.data?.reference_no
								? resBuy?.data?.reference_no
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: dataRes?.code ? dataRes?.code : 300,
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
						console.log({ errorAPI: resBuy?.data }, "electricity", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resErr?.reference
								? resErr?.reference
								: getUniquePasscode(10),
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: resErr?.success?.includes("false") ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "electricity", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.success?.includes("false") ? 300 : 400,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
							"electricity side"
						);
					}
				}
			}

			if (nameType === "ringo") {
				try {
					resBuy = await axios.post(
						`https://www.api.ringo.ng/api/agent/p2`,
						{
							serviceCode: "P-ELECT",
							disco,
							meterNo,
							type,
							amount,
							phonenumber: phoneNumber,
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
					console.log({ electricity: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "300") {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						var newTransactionFailed = new TransactionModel({
							item_id,
							transactionType: findPlanId?.categoryId,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: dataRes?.code ? dataRes?.code : 300,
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
						console.log({ errorAPI: resBuy?.data }, "electricity", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resBuy?.data?.code,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
						let update =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };

						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update
						);
						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req,
						// 	"newTransaction"
						// );
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							reference: resErr?.reference
								? resErr?.reference
								: getUniquePasscode(10),
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${meterNo}`,
							code: resErr?.code ? resErr?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "electricity", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.code ? resErr?.code : 300,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
							"electricity side"
						);
					}
				}
			}

			if (nameType === "uzobest") {
				try {
					resBuy = await axios.post(
						`https://uzobestgsm.ng/api/v1/purchase_electricity`,
						{
							phone_number: phone?.split(" ")?.join(""),
							meter_type: type?.toLowerCase(),
							amount,
							disco_name: disco,
							meter_number: meterNo,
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
						reference: resBuy?.data?.transaction_id
							? resBuy?.data?.transaction_id
							: item_id,
						msg: resBuy?.data?.response || resBuy?.data?.message,
					};
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error.response?.data;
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
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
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
							description: `${type} ${disco} Electricity Purchase of NGN ${numberWithCommas(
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
						// 	req,
						// 	"newTransaction"
						// );
						console.log({ errorAPI: resErr }, "electricity", nameType);
						let er = resErr?.response || resErr?.message || error?.message;

						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.status?.toLowerCase() === "pending" ? 400 : 300,
							reference: item_id,
							error: [
								{
									path: `electricity-${nameType}`,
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
							"electricity side"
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
						`/electricity/buy`,
						{
							type,
							disco,
							phoneNumber: phoneNumber?.split(" ")?.join(""),
							amount,
							meterNo,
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
										: nameType === "honourworld"
										? `Bearer ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.HONOURWORLD_API_KEY
										  }`
										: nameType === "vickybest"
										? `Bearer ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.VICKYBEST_API_KEY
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
							electricity: resBuy?.data,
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
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							description: `${type} ${disco} electricity purchase of NGN ${amount} for ${meterNo}`,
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
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});

						newTransactionFailed?.save();
						console.log({ errorAPI: resBuy?.data }, "electricity");
						let er = resBuy?.data?.message;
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
						type: "electricity",
						properties: {
							disco,
							type,
							meterNo,
							phoneNumber,
							amount: factorPrice,
							resData: resErr,
						},
						description: `${type} ${disco} electricity purchase of NGN ${amount} for ${meterNo}`,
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
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					console.log(
						{ errorAPI: resErr, message: error?.message },
						"electricity"
					);
					let er = resErr?.error?.[0]?.msg || resErr?.message || error?.message;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code,
						reference: item_id,
						error: [
							{
								param: `electricity-${nameType}`,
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
					let serviceID = "ibadan";
					if (disco?.toLowerCase()?.includes("ikedc")) {
						serviceID = "ikeja";
					}
					if (disco?.toLowerCase()?.includes("ekedc")) {
						serviceID = "eko";
					}
					if (disco?.toUpperCase()?.includes("KEDCO")) {
						serviceID = "kano";
					}
					if (disco?.toUpperCase()?.includes("PHED")) {
						serviceID = "portharcourt";
					}
					if (disco?.toUpperCase()?.includes("JEC")) {
						serviceID = "jos";
					}
					if (disco?.toUpperCase()?.includes("KAEDCO")) {
						serviceID = "kaduna";
					}
					if (disco?.toUpperCase()?.includes("AEDC")) {
						serviceID = "abuja";
					}
					if (disco?.toUpperCase()?.includes("EEDC")) {
						serviceID = "enugu";
					}
					if (disco?.toUpperCase()?.includes("ABA")) {
						serviceID = "aba";
					}
					if (disco?.toUpperCase()?.includes("YEDC")) {
						serviceID = "yola";
					}
					if (disco?.toUpperCase()?.includes("BEDC")) {
						serviceID = "benin";
					}
					if (disco?.toUpperCase()?.includes("IBEDC")) {
						serviceID = "ibadan";
					}

					resBuy = await axios.post(
						process.env?.MY_ENV === "production"
							? `https://vtpass.com/api/pay`
							: `https://sandbox.vtpass.com/api/pay`,
						{
							phone: phoneNumber?.split(" ")?.join(""),
							serviceID: `${serviceID}-electric`,
							request_id: item_id?.slice(item_id?.lastIndexOf("|") + 1),
							amount,
							variation_code: type,
							billersCode: meterNo,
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
					console.log(
						{
							electricity: resBuy?.data,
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
							type: "electricity",
							deviceProperties: req?.deviceInfo,
							properties: {
								disco,
								type,
								meterNo,
								phoneNumber,
								amount: factorPrice,
								resData: resBuy?.data,
								dataRes,
							},
							description: `${type} ${disco} electricity purchase of NGN ${amount} for ${meterNo}`,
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

						console.log({ errorAPI: resBuy?.data }, "electricity", nameType);
						let er = dataRes?.msg;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `electricity-${nameType}`,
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
						type: "electricity",
						deviceProperties: req?.deviceInfo,
						properties: {
							disco,
							type,
							meterNo,
							phoneNumber,
							amount: factorPrice,
							resData: resBuy?.data,
						},
						description: `${type} ${disco} electricity purchase of NGN ${amount} for ${meterNo}`,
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

					console.log({ errorAPI: resErr }, "electricity", nameType);
					let er = resErr?.message ? resErr?.message : error?.message;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code ? resErr?.code : 300,
						reference: item_id,
						error: [
							{
								param: `electricity-${nameType}`,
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
		if (nameType === "sirpdata") {
			actualAmount = resBuy?.data?.description?.amountCharged;
		}

		var newTransaction = new TransactionModel({
			item_id,
			user: req?.user?._id,
			provider: nameType,
			type: "electricity",
			deviceProperties: req?.deviceInfo,
			properties: {
				disco,
				type,
				meterNo,
				phoneNumber,
				amount: factorPrice,
				resData: resBuy?.data,
				dataRes,
				token:
					resBuy?.data?.Token ||
					resBuy?.data?.token ||
					resBuy?.data?.purchased_code ||
					resBuy?.data?.description?.trueResponse?.Token,
				unit: resBuy?.data?.Units || resBuy?.data?.units || resBuy?.data?.unit,
			},
			amount: factorPrice,
			actualAmount,
			reference: dataRes?.reference
				? dataRes?.reference
				: getUniquePasscode(10),
			statusText: dataRes?.msg ? dataRes?.msg : "success",
			description: `${type} ${findDiscoId?.disco} electricity purchase of NGN ${amount} for ${meterNo}`,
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
			description: `${disco} electricity purchase`,
			item_id: wallet_item_id,
			domain: req?.userDomain,
			channel: req?.userAuth,
			deviceProperties: req?.deviceInfo,
			usage: "electricity",
		});

		await newHistory?.save();

		let settings = await SettingsModel.find(),
			commission = 1;

		if (settings?.length > 0) {
			commission = settings?.[0]?.electricityCommission;
			if (req?.user?.privilege === "reseller")
				commission =
					settings?.[0]?.electricityResellerCommission ||
					settings?.[0]?.electricityCommission;
			if (req?.user?.privilege === "standalone")
				commission =
					settings?.[0]?.electricityStandaloneCommission ||
					settings?.[0]?.electricityCommission;
		}

		var returnValue = (commission / 100) * Number(amount);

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
			return ErrorResponse(res, 400, error.message);
		}

		var debitComm =
			req?.userDomain === "test" ? wallet?.test_commission : wallet?.commission;

		var newHistory2 = new WalletHistory({
			transaction: newTransaction?._id,
			user: req?.user?._id,
			prevBalance: Number(debitComm),
			balance: Number(debitComm) + Number(returnValue),
			title: "commission",
			type: "credit",
			usage: "electricity",
			description: `${disco} electricity purchase`,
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

		await referralSystem(req, res, usecase, factorPrice, newTransaction?.type);
		await PendingTransactionModel.deleteMany({ user: req?.user?._id });
		currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());

		res.json({
			msg: `${type} ${
				findDiscoId?.disco
			} electricity purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for ${meterNo} ${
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
							token:
								resBuy?.data?.Token ||
								resBuy?.data?.token ||
								resBuy?.data?.purchased_code,
							unit:
								resBuy?.data?.Units ||
								resBuy?.data?.units ||
								resBuy?.data?.unit,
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
							test_available: Number(wallet?.test_available) + Number(amount),
							test_commission:
								Number(wallet?.test_commission) - Number(returnValue),
					  }
					: {
							available: Number(wallet?.available) - Number(amount),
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

export const validateELectricityMeterNo = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { meterNo, type, disco } = req?.body;

		let typeArr = ["PREPAID", "POSTPAID"];

		if (type) type = type?.toUpperCase();
		if (disco) disco = disco?.toUpperCase();

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 404, "", "", [
				{
					msg: "Invalid electricity type",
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
				let serviceID = "ibadan";
				if (disco?.toLowerCase()?.includes("ikedc")) {
					serviceID = "ikeja";
				}
				if (disco?.toLowerCase()?.includes("ekedc")) {
					serviceID = "eko";
				}
				if (disco?.toUpperCase()?.includes("KEDCO")) {
					serviceID = "kano";
				}
				if (disco?.toUpperCase()?.includes("PHED")) {
					serviceID = "portharcourt";
				}
				if (disco?.toUpperCase()?.includes("JEC")) {
					serviceID = "jos";
				}
				if (disco?.toUpperCase()?.includes("KAEDCO")) {
					serviceID = "kaduna";
				}
				if (disco?.toUpperCase()?.includes("AEDC")) {
					serviceID = "abuja";
				}
				if (disco?.toUpperCase()?.includes("EEDC")) {
					serviceID = "enugu";
				}
				if (disco?.toUpperCase()?.includes("ABA")) {
					serviceID = "aba";
				}
				if (disco?.toUpperCase()?.includes("YEDC")) {
					serviceID = "yola";
				}
				if (disco?.toUpperCase()?.includes("BEDC")) {
					serviceID = "benin";
				}
				if (disco?.toUpperCase()?.includes("IBEDC")) {
					serviceID = "ibadan";
				}
				let url =
					process.env?.MY_ENV === "production"
						? `https://vtpass.com/api/merchant-verify`
						: `https://sandbox.vtpass.com/api/merchant-verify`;

				resBuy = await axios.post(
					url,
					{
						serviceID: `${serviceID}-electric`?.toLowerCase(),
						type: type?.toLowerCase(),
						billersCode: meterNo,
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
				console.log({ electricity: resBuy?.data }, nameType);
				if (resBuy?.data?.content?.error) {
					console.log({ errorAPI: resBuy?.data }, "electricity", nameType);
					let er = resBuy?.data?.content?.error;
					return ErrorResponse(res, 400, null, null, null, {
						error: [
							{
								param: `electricity-${nameType}`,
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
				console.log({ errorAPI: resErr }, "electricity", nameType);
				let er = resErr?.message ? resErr?.message : error?.message;
				return ErrorResponse(res, 400, null, null, null, {
					code: resErr?.code ? resErr?.code : 300,
					error: [
						{
							param: `electricity-${nameType}`,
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

		res.json({ msg: `${disco} validation successful`, data: resBuy?.data });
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

export const getELectricityDisco = async (req, res) => {
	try {
		let find = {};
		if (!req?.url?.includes("/direct-electricity"))
			find = { enabler: "enable" };

		let data = await ElectricityModel?.find(find)
				.populate(`category`, "name enabler")
				.sort("disco category"),
			returnedData = [];

		for (let d = 0; d < data.length; d++) {
			if (req?.userAuth === "api") {
				let datum = {
					image: data?.[d]?.image,
					disco: data?.[d]?.disco,
					fullname: data?.[d]?.fullname,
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

		let main = {
			msg: "Electricity retrieved successfully",
			data: returnedData,
		};

		let success = client.set(
			`${req?.method}${req?.originalUrl}`,
			main,
			60 * 20
		);

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const addDiscoType = async (req, res) => {
	try {
		let { image, disco, fullname, category } = req.body;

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

		let checkDP = await ElectricityModel.findOne({
			disco: disco?.toUpperCase(),
		});
		if (checkDP)
			errArr?.push({
				msg: "Electricity disco exist",
				param: "disco",
			});
		let checkDPFull = await ElectricityModel.findOne({
			fullname: fullname?.toUpperCase(),
		});
		if (checkDPFull)
			errArr?.push({
				msg: "Electricity fullname exist",
				param: "fullname",
			});

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		var newSet = new ElectricityModel({
			disco: disco?.toUpperCase(),
			fullname,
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

		let sendIt = await ElectricityModel.findById(newSet?._id).populate(
			`category`,
			"name"
		);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `added disco ${disco?.toUpperCase()}`,
			domain: req?.userDomain,
			reference: newSet?._id,
			IdPath: "Electricity",
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Disco ${fullname} added`,
			data: sendIt,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const editDiscoType = async (req, res) => {
	try {
		let { image, disco, fullname, enabler } = req.body,
			{ electricity } = req?.params;

		var finalData = [],
			savedData = [],
			errArr = [];

		let checkIdElectricity = isValidObjectId(electricity);
		if (!checkIdElectricity)
			errArr.push({
				msg: "Invalid electricity id",
				param: "electricity",
			});
		if (checkIdElectricity) {
			var findElectricity = await ElectricityModel.findById(electricity);

			if (!findElectricity)
				errArr.push({
					msg: "Invalid electricity id",
					param: "electricity",
				});
		}

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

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

		let checkDP = await ElectricityModel.findOne({
			disco: disco?.toUpperCase(),
		});
		if (checkDP && checkDP?._id?.toString() !== electricity)
			errArr?.push({
				msg: "Electricity disco exist",
				param: "disco",
			});
		let checkDPFull = await ElectricityModel.findOne({
			fullname,
		});

		if (checkDPFull && checkDPFull?._id?.toString() !== electricity)
			errArr?.push({
				msg: "Electricity fullname exist",
				param: "fullname",
			});

		if (enabler) {
			let enableArr = ["enable", "disable"];
			if (!enableArr?.includes(enabler))
				errArr.push({
					msg: "Invalid enabler option, kindly double check",
					param: "enabler",
					suggestions: enableArr,
				});
		}

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		var newSet = await ElectricityModel.findByIdAndUpdate(
			electricity,
			{
				disco: disco ? disco?.toUpperCase() : findElectricity?.disco,
				fullname: fullname ? fullname : findElectricity?.fullname,
				enabler: enabler ? enabler : findElectricity?.enabler,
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
		}

		let sendIt = await ElectricityModel.findById(newSet?._id).populate(
			`category`,
			"name"
		);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `edited disco ${sendIt?.disco?.toUpperCase()} entries`,
			domain: req?.userDomain,
			reference: sendIt?._id,
			IdPath: "Electricity",
			data: findElectricity,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Disco ${
				fullname ? fullname : findElectricity?.fullname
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

export const deleteELectricityPlan = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { electricity } = req?.params;

		let errArr = [];

		let checkId = isValidObjectId(electricity);
		if (!checkId)
			errArr.push({
				msg: "Invalid electricity id",
				param: "electricity",
			});

		if (checkId) {
			var findId = await ElectricityModel.findById(electricity).populate(
				"category"
			);

			if (!findId)
				errArr.push({
					msg: "Invalid electricity id",
					param: "electricity",
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await ElectricityModel.findByIdAndDelete(electricity, { new: true });

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `deleted disco ${findId?.disco?.toUpperCase()}`,
			domain: req?.userDomain,
			reference: findId?._id,
			IdPath: "Electricity",
			data: findId,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Electricity disco ${findId?.fullname} deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const toggleAllDiscoPlan = async (req, res) => {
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

		await ElectricityModel.updateMany({}, { enabler }, { new: true });

		let data = await ElectricityModel.find()
			.populate(`category`, "name")
			.sort("disco category");

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `toggled all disco status to ${enabler}d`,
			domain: req?.userDomain,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `All disco ${enabler}d successfully`,
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export let referralSystem = async (
	req,
	res,
	usecase,
	factorPrice,
	type,
	thisCase = "transaction"
) => {
	let referral = await ReferralModel.findOne({ user: req?.user?._id });
	if (referral) {
		if (
			usecase?.[0]?.referralBonus === "enable" &&
			usecase?.[0]?.referralBonusType === thisCase
		) {
			let walletUser = await WalletModel.findOne({
				user: referral?.referee,
			});
			var returnValue2 = 10,
				passThrough = "true";
			if (thisCase === "wallet")
				if (
					usecase?.[0]?.referralBonusMini &&
					usecase?.[0]?.referralBonusMini > factorPrice
				)
					passThrough = "false";
			if (usecase?.[0]?.referralBonusFixed === "fixed")
				returnValue2 = Number(usecase?.[0]?.referralBonusValue);
			if (usecase?.[0]?.referralBonusFixed === "percentage")
				returnValue2 =
					(Number(usecase?.[0]?.referralBonusValue) / 100) *
					Number(factorPrice);
			if (passThrough === "true") {
				let findExisting = await WalletHistory.find({
					"data.user": referral?.user?.toString(),
					"data.referee": referral?.referee?.toString(),
					"title": "referral",
				});
				if (findExisting?.length < usecase?.[0]?.referralBonusLimit)
					if (walletUser) {
						try {
							var wallet_item_id = await getSerialNo(
								res,
								WalletHistory,
								"WH|R",
								{
									user: walletUser?.user,
									title: "referral",
								}
							);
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
							description: `Referral bonus for user ${req?.user?.lastName} ${req?.user?.firstName}`,
							item_id: wallet_item_id,
							amount: Number(returnValue2),
							domain: "live",
							channel: "auth",
							// data: req?.body,
							status: true,
							statusText: "funded",
							title: "referral",
							data: {
								user: referral?.user?.toString(),
								referee: referral?.referee?.toString(),
								type,
								case: thisCase,
							},
						});
						await newWallet?.save();

						let update =
							req?.userDomain === "test"
								? {
										test_referral:
											Number(walletUser?.test_referral) + Number(returnValue2),
								  }
								: {
										referral:
											Number(walletUser?.referral) + Number(returnValue2),
								  };
						await WalletModel.findOneAndUpdate(
							{ user: walletUser?.user },
							update
						);
					}
			}
		}
	}
};

export const FilterElectricityCurrent = () => {
	currentUsers = currentUsers?.filter(
		it => moment.duration(moment(it?.time).diff(moment())).asMinutes() > 5
	);
};
