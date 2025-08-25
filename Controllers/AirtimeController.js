import axios from "axios";
import { validationResult } from "express-validator";
import {
	ErrorResponse,
	getUniquePasscode,
	numberWithCommas,
} from "../Middlewares/ClassExports.cjs";
import BillerModel from "../Models/BillerModel.js";
import CategoryModel from "../Models/CategoryModel.js";
import ProductModel from "../Models/ProductModel.js";
import SettingsModel from "../Models/SettingsModel.js";
import TransactionModel from "../Models/TransactionModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import WalletModel from "../Models/WalletModel.js";
import { getSerialNo } from "./DataController.js";
import bcrypt from "bcryptjs";
import UseCaseModel from "../Models/UseCaseModel.js";
import moment from "moment";
import PendingTransactionModel from "../Models/PendingTransactionModel.js";
import BlacklistModel from "../Models/BlacklistModel.js";
import EnvAlt from "../Models/EnvAlt.js";

let currentUsers = [];

export const DeleteData = (data = currentUsers, payload) => {
	const filterItem =
		data?.length > 0 ? [...data.filter(item => item.user !== payload)] : [];
	return filterItem;
};

export const buyAirtime = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();
		if (req?.user?.privilege !== "superadmin")
			if (usecase?.[0]?.airtime !== "enable")
				return ErrorResponse(
					res,
					400,
					"This service is currently not available, please try again later",
					"airtime"
				);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { phone, network, amount, pin, type, apiRefId, callbackUrl } =
			req?.body;

		var networkArr = ["MTN", "AIRTEL", "GLO", "9MOBILE"];

		if (!networkArr?.includes(network?.toUpperCase()))
			return ErrorResponse(res, 400, "", "", [
				{
					msg: "Invalid network type",
					param: "network",
					suggesstions: networkArr,
				},
			]);

		let productCheck = await ProductModel.findOne({ name: "airtime" });

		var findPlanId = await CategoryModel.findOne({
			product: productCheck?._id,
			categoryId: { $regex: network, $options: "i" },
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
					"network"
				);

		let findRef = await BlacklistModel.findOne({
			reference: phone,
			type: "telephone",
		});

		if (findRef)
			return ErrorResponse(
				res,
				400,
				"You cannot buy this product; please contact support for assistance.",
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

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

		if (Number(usecase?.[0]?.airtimeMini) > Number(amount))
			return ErrorResponse(
				res,
				400,
				`Minimum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.airtimeMini).toFixed(2)
				)}`,
				"airtimeMini"
			);
		if (Number(usecase?.[0]?.airtimeMax) < Number(amount))
			return ErrorResponse(
				res,
				400,
				`Maximum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.airtimeMax).toFixed(2)
				)}`,
				"airtimeMax"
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
				type: "airtime",
				createdAt: {
					$gte: dateInit,
				},
				channel: req?.userAuth,
			};
			if (req?.userAuth === "api") {
				checker = {
					...checker,
					"properties.network": network,
					"properties.phone": phone?.split(" ")?.join(""),
					"properties.amount": amount,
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
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("honourworld")) {
			nameType = "honourworld";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("smeplug")) {
			nameType = "smeplug";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("odisco")) {
			nameType = "odisco";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("starnuel")) {
			nameType = "starnuel";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("chosen")) {
			nameType = "chosen";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("rpi")) {
			nameType = "rpi";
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
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("uzobest")) {
			nameType = "uzobest";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("uzobestgsm")) {
			nameType = "uzobestgsm";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("vtpass")) {
			nameType = "vtpass";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("ogdams")) {
			nameType = "ogdams";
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
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("clukonnect")) {
			nameType = "clukonnect";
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
		// nameType = "edivatelecomm";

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
				type: "airtime",
				deviceProperties: req?.deviceInfo,
				properties: {
					phone: phone?.split(" ")?.join(""),
					network,
					amount: amount,
					type,
				},
				amount: amount,
				reference: getUniquePasscode(10),
				statusText: "pending",
				description: `${network} Airtime purchase of NGN ${numberWithCommas(
					Number(amount).toFixed(2)
				)} for ${phone?.split(" ")?.join("")}`,
				domain: req?.userDomain,
				channel: req?.userAuth,
				prevBalance: Number(200),
				balance: Number(100) - Number(10),
				transactionType: findPlanId?.categoryId,
			});
			newPendingTransaction?.save();
		}

		let today = moment(moment().subtract(24, "hours"));
		let date = today.toISOString();

		try {
			var item_id = await getSerialNo(res, TransactionModel, "TN|A", {
				user: req?.user?._id,
				type: "airtime",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});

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

		if (req?.userDomain === "test") {
			if (Number(factorPrice) > Number(wallet?.test_available))
				return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
		}

		if (req?.userDomain === "live") {
			if (Number(factorPrice) > Number(wallet?.available))
				return ErrorResponse(res, 400, "Insufficient wallet fund", "wallet");
		}
		// console.log("pretoken", nameType);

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

		let wapayToken;
		if (["wapay", "edivatelecomm"]?.includes(nameType)) {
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

		if (nameType === "rossytechs") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "rossytechs", $options: "i" },
			});
			try {
				var resp = await axios.get(
					`https://rossytechs.com
					/api/user`,
					{
						headers: {
							Authorization: `Token ${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.ROSSYTECHS_KEY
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
									: nameType === "uzobestgsm"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.UZOBESTGSM_KEY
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

		// if (nameType === "honourworld") {
		// 	let tokenBiller = await BillerModel.findOne({
		// 		billerId: { $regex: "honourworld", $options: "i" },
		// 	});
		// 	try {
		// 		var resp = await axios.get(
		// 			"https://api.honourworld.com/api/v1/fetch/balance",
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

		// 		var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		// 	} catch (error) {
		// 		console.log(error.message);
		// 		return res.status(400).json({
		// 			msg: error?.response?.data?.message || error.message,
		// 		});
		// 	}
		// 	if (data?.balance)
		// 		if (Number(data?.balance) < Number(factorPrice))
		// 			return ErrorResponse(res, 400, null, null, [
		// 				{
		// 					msg: "Service is not available at the moment, kindly check back later",
		// 					param: "biller",
		// 					details:
		// 						req?.userAuth === "api"
		// 							? ""
		// 							: "Insufficient fund on honourworld account",
		// 				},
		// 			]);
		// }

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

		var debitWallet =
			req?.userDomain === "test" ? wallet?.test_available : wallet?.available;

		let update1 =
			req?.userDomain === "test"
				? { $inc: { test_available: -Number(factorPrice) } }
				: { $inc: { available: -Number(factorPrice) } };
		await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);

		if (req?.userDomain === "live") {
			let newType = "vtu";
			if (
				type &&
				["vtu", "share&sell", "awuf4u"]?.includes(type?.toLowerCase())
			)
				newType = type;
			if (nameType === "ogdams") {
				try {
					let product_id = 1;
					newType = type === "share&sell" ? "sns" : type;
					newType = type === "awuf4u" ? "awuf4u" : type;
					if (network?.toUpperCase() === "AIRTEL") product_id = 2;
					if (network?.toUpperCase() === "GLO") product_id = 3;
					if (network?.toUpperCase() === "9MOBILE") product_id = 4;
					resBuy = await axios.post(
						`https://simhosting.ogdams.ng/api/v1/vend/airtime`,
						{
							phoneNumber: phone?.split(" ")?.join(""),
							networkId: product_id,
							amount,
							type: newType,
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
					console.log({ airtime: resBuy?.data }, nameType);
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
					let resErr = error?.response?.data;
					if (resErr?.code === 424 || !resErr) {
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code: resErr ? (resErr?.code === 424 ? 300 : 400) : 300,
									reference: resErr?.data?.ref,
									msg: resErr?.data?.msg,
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
							reference: resErr?.reference
								? resErr?.reference
								: getUniquePasscode(10),
							statusText: resErr?.data?.msg ? resErr?.data?.msg : "failed",
							description: `${network} Airtime Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.split(" ")?.join("")}`,
							provider: nameType,
							code: resErr ? (resErr?.code === 424 ? 300 : 400) : 300,
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.data?.msg ? resErr?.data?.msg : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr ? (resErr?.code === 424 ? 300 : 400) : 300,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							code: resErr?.code,
							msg: resErr?.data?.msg,
							reference: resErr?.data?.ref,
						};
						resBuy = error?.response;
					}
				}
			}

			if (nameType === "clubkonnect") {
				let tokenBiller = await BillerModel.findOne({
					billerId: { $regex: "clubkonnect", $options: "i" },
				});
				let product_id = "01";
				newType = type === "share&sell" ? "sns" : type;
				newType = type === "awuf4u" ? "awuf4u" : type;
				if (network?.toUpperCase() === "AIRTEL") product_id = "04";
				if (network?.toUpperCase() === "GLO") product_id = "02";
				if (network?.toUpperCase() === "9MOBILE") product_id = "03";
				try {
					let url = `https://www.nellobytesystems.com/APIAirtimeV1.asp?UserID=${
						tokenBiller?.apiKey || process.env.CLUBKONNECT_USERID
					}&APIKey=${
						tokenBiller?.secondApiKey || process.env.CLUBKONNECT_API_KEY
					}&MobileNetwork=${product_id}&Amount=${amount}&MobileNumber=${phone
						?.split(" ")
						?.join("")}${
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
							type: "airtime",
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
							description: `${network} Airtime Purchase`,
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime", nameType);
						let er = resBuy?.data?.status;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							type: "airtime",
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
							description: `${network} Airtime Purchase of NGN ${numberWithCommas(
								Number(factorPrice).toFixed(2)
							)} for ${phone?.split(" ")?.join("")}`,
							provider: nameType,
							code: resErr ? (resErr?.code === 424 ? 300 : 400) : 300,
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime", nameType);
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
									param: `airtime-${nameType}`,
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
					let product_id = 1;
					newType = type === "share&sell" ? "Share and Sell" : type || "VTU";
					newType = type === "awuf4u" ? "awuf4U" : type || "VTU";
					if (network?.toUpperCase() === "AIRTEL") product_id = 4;
					if (network?.toUpperCase() === "GLO") product_id = 2;
					if (network?.toUpperCase() === "9MOBILE") product_id = 3;
					if (["gladtidingsdata"]?.includes(nameType)) {
						if (network?.toUpperCase() === "AIRTEL") product_id = 3;
						if (network?.toUpperCase() === "9MOBILE") product_id = 6;
					}
					resBuy = await axios.post(
						nameType === "chosen"
							? `https://thechosendata.com/api/topup/`
							: nameType === "husmo"
							? `https://husmodataapi.com/api/topup/`
							: nameType === "datastation"
							? `${
									envAlt?.datastationUrl ||
									process.env.DATASTATION_URL ||
									"https://datastation.com.ng"
							  }/api/topup/`
							: nameType === "rossytechs"
							? `https://rossytechs.com/api/topup/`
							: nameType === "kvdata"
							? `https://kvdata.net/api/topup/`
							: nameType === "uzobestgsm"
							? `https://uzobestgsm.com/api/topup/`
							: nameType === "gladtidingsdata"
							? `https://gladtidingsdata.com/api/topup/`
							: nameType === "geodnatechsub"
							? `https://geodnatechsub.com/api/topup/`
							: nameType === "bello-ventures"
							? `https://bello-ventures.com/api/topup/`
							: nameType === "fordlink"
							? `https://fordlink.net/api/topup/`
							: nameType === "datamesolution"
							? `https://datamesolution.com/api/topup/`
							: nameType === "maskawasub"
							? `https://maskawasub.com/api/topup/`
							: `https://www.rpidatang.com/api/topup/`,
						{
							mobile_number: phone?.split(" ")?.join(""),
							network: product_id,
							Ported_number: true,
							amount,
							airtime_type: newType,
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
										: nameType === "uzobestgsm"
										? `Token ${
												tokenBiller?.apiKey
													? tokenBiller?.apiKey
													: process.env.UZOBESTGSM_KEY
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
					console.log({ resBuy: resBuy?.data });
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
							airtime: resBuy?.data,
							amount,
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
							type: "airtime",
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
							description: `${network} Airtime Purchase`,
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime", nameType);
						let er = resBuy?.data?.api_response;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
						code =
							resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300;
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
						code: resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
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
							type: "airtime",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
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
							description: `${network} Airtime Purchase`,
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime", nameType);
						let thisEr = dataRes?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code:
								resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							"airtime side"
						);
					}
				}
			}

			if (nameType === "easyaccess") {
				try {
					let product_id = "01";

					if (network?.toUpperCase() === "AIRTEL") product_id = "03";
					if (network?.toUpperCase() === "GLO") product_id = "02";
					if (network?.toUpperCase() === "9MOBILE") product_id = "04";
					resBuy = await axios.post(
						`https://easyaccess.com.ng/api/airtime.php`,
						{
							mobileno: phone?.split(" ")?.join(""),
							network: product_id,
							airtime_type: "001",
							client_reference: item_id,
							amount,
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
					console.log({ airtime: resBuy?.data }, nameType);

					if (resBuy?.data?.success?.includes("false")) {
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
							type: "airtime",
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
							reference: resBuy?.data?.reference_no
								? resBuy?.data?.reference_no
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${network} Airtime Purchase`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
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
							reference: resErr?.reference_no
								? resErr?.reference_no
								: getUniquePasscode(10),
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${network} Airtime Purchase`,
							code: resErr?.success?.includes("false") ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.success?.includes("false") ? 300 : 400,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							code: resErr?.success?.includes("failed") ? 300 : 400,
							msg: resErr?.message,
							reference: resErr?.reference_no,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"airtime side"
						);
					}
				}
			}

			if (nameType === "frankeyconnect") {
				// console.log({ frankeyconnectToken });

				try {
					let product_id = 1;

					if (network?.toUpperCase() === "AIRTEL") product_id = 2;
					if (network?.toUpperCase() === "GLO") product_id = 3;
					if (network?.toUpperCase() === "9MOBILE") product_id = 4;
					resBuy = await axios.post(
						`https://frankeyconnect.com/api/airtime`,
						{
							"phone": phone?.split(" ")?.join(""),
							"network": product_id,
							"plan_type": "VTU",
							"request-id": item_id,
							amount,
							"bypass": false,
						},
						{
							headers: {
								Authorization: `Token ${frankeyconnectToken}`,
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
					console.log({ airtime: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "fail" || !resBuy?.data?.status) {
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
							type: "airtime",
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
							reference: resBuy?.data?.reference_no
								? resBuy?.data?.reference_no
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${network} Airtime Purchase`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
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
							reference: resErr?.reference_no
								? resErr?.reference_no
								: getUniquePasscode(10),
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${network} Airtime Purchase`,
							code: resErr?.status === "fail" ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							"airtime side"
						);
					}
				}
			}

			if (["pearstelecom", "legitdataway"]?.includes(nameType)) {
				try {
					let product_id = 1;

					if (network?.toUpperCase() === "AIRTEL") product_id = 2;
					if (network?.toUpperCase() === "GLO") product_id = 3;
					if (network?.toUpperCase() === "9MOBILE") product_id = 4;
					resBuy = await axios.post(
						nameType === "pearstelecom"
							? `https://pearstelecoms.com/api/airtime`
							: `https://legitdataway.com/api/topup/`,
						{
							"phone": phone?.split(" ")?.join(""),
							"network": product_id,
							"plan_type": "VTU",
							"request-id": item_id,
							amount,
							"bypass": false,
						},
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
					console.log({ airtime: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "fail" || !resBuy?.data?.status) {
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
							type: "airtime",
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
							reference: resBuy?.data?.reference_no
								? resBuy?.data?.reference_no
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${network} Airtime Purchase`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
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
							reference: resErr?.reference_no
								? resErr?.reference_no
								: getUniquePasscode(10),
							statusText: resErr?.message ? resErr?.message : "failed",
							description: `${network} Airtime Purchase`,
							code: resErr?.status === "fail" ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							"airtime side"
						);
					}
				}
			}

			if (["wapay", "salompay", "edivatelecomm"]?.includes(nameType)) {
				try {
					let product_id = 1;

					if (network?.toUpperCase() === "AIRTEL") product_id = 2;
					if (network?.toUpperCase() === "GLO") product_id = 3;
					if (network?.toUpperCase() === "9MOBILE") product_id = 4;
					resBuy = await axios.post(
						nameType === "wapay"
							? `https://wapay.com.ng/api/airtime/`
							: nameType === "edivatelecomm"
							? `https://edivatelecomm.com.ng/api/airtime/`
							: "https://get.salompay.com/api/v1/airtime/",
						{
							phone: phone?.split(" ")?.join(""),
							network: product_id,
							airtime_type: "VTU",
							ref: item_id,
							amount,
							ported_number: true,
						},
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
							resBuy?.data?.response ||
							resBuy?.data?.msg ||
							resBuy?.data?.Status,
					};
					console.log({ airtime: resBuy?.data }, nameType);

					if (resBuy?.data?.status === "fail" || !resBuy?.data?.status) {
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
							type: "airtime",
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
							reference: resBuy?.data?.reference_no
								? resBuy?.data?.reference_no
								: item_id,
							statusText:
								dataRes?.msg ||
								resBuy?.data?.message ||
								resBuy?.data?.msg ||
								"failed",
							description: `${network} Airtime Purchase`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime", nameType);
						let er = dataRes?.msg || resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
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
							reference: resErr?.reference_no
								? resErr?.reference_no
								: getUniquePasscode(10),
							statusText: resErr?.message || resErr?.msg || "failed",
							description: `${network} Airtime Purchase`,
							code: resErr?.status === "fail" ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.message || resErr?.msg || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							msg: resErr?.message || resErr?.msg,
							reference: resErr?.reference_no,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"airtime side"
						);
					}
				}
			}

			if (["sirpdata"]?.includes(nameType)) {
				try {
					let product_id = 1;

					if (network?.toUpperCase() === "AIRTEL") product_id = 2;
					if (network?.toUpperCase() === "GLO") product_id = 3;
					if (network?.toUpperCase() === "9MOBILE") product_id = 4;
					resBuy = await axios.post(
						"https://sirpdata.com/api/airtime",
						{
							phone: phone?.split(" ")?.join(""),
							networkId: product_id,
							type: "VTU",
							ref: item_id,
							amount,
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
							resBuy?.data?.description?.trueResponse ||
							resBuy?.data?.description?.narration ||
							resBuy?.data?.msg ||
							resBuy?.data?.Status,
					};
					console.log({ airtime: resBuy?.data }, nameType);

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
							type: "airtime",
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
							reference: resBuy?.data?.description?.ourRef || item_id,
							statusText:
								dataRes?.msg ||
								resBuy?.data?.message ||
								resBuy?.data?.msg ||
								"failed",
							description: `${network} Airtime Purchase`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime", nameType);
						let er = dataRes?.msg || resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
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
							statusText:
								resErr?.description?.errorResponse ||
								resErr?.description?.narration ||
								"failed",
							description: `${network} Airtime Purchase`,
							code: resErr?.status === "fail" ? 300 : 400,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.message || resErr?.msg || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							code: resErr?.status?.toString()?.startsWith("4") ? 300 : 400,
							msg:
								resErr?.description?.errorResponse ||
								resErr?.description?.trueResponse ||
								resErr?.description?.narration ||
								"",
							reference: resErr?.description?.ourRef,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"airtime side"
						);
					}
				}
			}

			if (nameType === "ringo") {
				try {
					let product_id = "MFIN-5-OR";

					if (network?.toUpperCase() === "AIRTEL") product_id = "MFIN-1-OR";
					if (network?.toUpperCase() === "GLO") product_id = "MFIN-6-OR";
					if (network?.toUpperCase() === "9MOBILE") product_id = "MFIN-2-OR";
					resBuy = await axios.post(
						`https://www.api.ringo.ng/api/agent/p2`,
						{
							msisdn: phone?.split(" ")?.join(""),
							product_id,
							serviceCode: "VAR",
							request_id: item_id,
							amount,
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
					console.log({ airtime: resBuy?.data }, nameType);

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
							type: "airtime",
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
							reference: resBuy?.data?.TransRef
								? resBuy?.data?.TransRef
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${network} Airtime Purchase`,
							code: dataRes?.code ? dataRes?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime", nameType);
						let er = resBuy?.data?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resBuy?.data?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
					if (resErr?.status !== "400") {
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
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
							description: `${network} Airtime Purchase`,
							code: resErr?.code ? resErr?.code : 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.message ? resErr?.message : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.code ? resErr?.code : 300,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							"airtime side"
						);
					}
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
							serviceID:
								network?.toLowerCase() === "9mobile" ? "etisalat" : network,
							request_id: item_id?.slice(item_id?.lastIndexOf("|") + 1),
							amount,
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
							airtime: resBuy?.data,
							amount,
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
							type: "airtime",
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
							reference: dataRes?.reference,
							statusText: dataRes?.msg ? dataRes?.msg : "failed",
							description: `${network} Airtime purchase of NGN ${factorPrice} for ${phone
								?.split(" ")
								?.join("")}`,
							code: dataRes?.code ? dataRes?.code : 300,
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime", nameType);
						let er = dataRes?.msg;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
						type: "airtime",
						deviceProperties: req?.deviceInfo,
						properties: {
							phone: phone?.split(" ")?.join(""),
							network,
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
						description: `${network} Airtime purchase of NGN ${factorPrice} for ${phone
							?.split(" ")
							?.join("")}`,
						code: resErr?.code ? resErr?.code : 300,
					});
					newTransactionFailed?.save();

					console.log({ errorAPI: resErr }, "airtime", nameType);
					let er = resErr?.message ? resErr?.message : error?.message;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code ? resErr?.code : 300,
						reference: item_id,
						error: [
							{
								param: `airtime-${nameType}`,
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
					let product_id = 1;

					if (network?.toUpperCase() === "AIRTEL") product_id = 2;
					if (network?.toUpperCase() === "GLO") product_id = 4;
					if (network?.toUpperCase() === "9MOBILE") product_id = 3;
					resBuy = await axios.post(
						`https://smeplug.ng/api/v1/airtime/purchase`,
						{
							phone: phone?.split(" ")?.join(""),
							network_id: product_id,
							customer_reference: item_id,
							amount,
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
					if (resErr?.data?.current_status !== "pending") {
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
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
							description: `${network} Airtime Purchase`,
							code: resErr?.data?.current_status === "pending" ? 400 : 300,
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req
						// );
						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.msg ? resErr?.msg : error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.data?.current_status === "pending" ? 400 : 300,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							"airtime side"
						);
					}
				}
			}

			if (nameType === "odisco") {
				try {
					resBuy = await axios.post(
						`https://odisco.com.ng/api/airtime/?apikey=${
							tokenBiller?.apiKey ? tokenBiller?.apiKey : process.env.ODISCO_KEY
						}&network_code=${network}&phone=${phone
							?.split(" ")
							?.join("")}&amount=${amount}`
					);
					dataRes = {
						code:
							resBuy?.data?.status?.toString() === "true"
								? 200
								: resBuy?.data?.status?.toString() === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.data?.reference || item_id,
						msg: resBuy?.data?.message,
					};
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.data?.status?.toString() !== "pending") {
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code:
										resErr?.data?.status?.toString() === "pending" ? 400 : 300,
									reference: item_id,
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
							reference: item_id,
							statusText: resErr?.msg ? resErr?.msg : "failed",
							description: `${network} Airtime Purchase`,
							code: resErr?.data?.status?.toString() === "pending" ? 400 : 300,
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req
						// );
						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.message || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.data?.current_status === "pending" ? 400 : 300,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							msg: resErr?.message,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"airtime side"
						);
					}
				}
			}

			if (nameType === "starneul") {
				try {
					resBuy = await axios.post(
						`https://starnuelsub.com.ng/api/airtime/`,
						{
							mobile_number: phone?.split(" ")?.join(""),
							network: product_id,
							ref: item_id,
							amount,
						},
						{
							headers: {
								Authorization: `TOKEN ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.STARNEUL_KEY
								}`,
							},
						}
					);
					dataRes = {
						code:
							resBuy?.data?.status?.toString() === "true"
								? 200
								: resBuy?.data?.status?.toString() === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.data?.reference || item_id,
						msg: resBuy?.data?.message,
					};
					console.log({ data: resBuy?.data }, nameType);
				} catch (error) {
					let resErr = error?.response?.data;
					if (resErr?.data?.status?.toString() !== "pending") {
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code:
										resErr?.data?.status?.toString() === "pending" ? 400 : 300,
									reference: item_id,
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
							reference: item_id,
							statusText: resErr?.msg ? resErr?.msg : "failed",
							description: `${network} Airtime Purchase`,
							code: resErr?.data?.status?.toString() === "pending" ? 400 : 300,
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req
						// );
						console.log({ errorAPI: resErr }, "airtime", nameType);
						let er = resErr?.message || error?.message;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: resErr?.data?.current_status === "pending" ? 400 : 300,
							reference: item_id,
							error: [
								{
									param: `airtime-${nameType}`,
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
							msg: resErr?.message,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"airtime side"
						);
					}
				}
			}

			if (nameType === "uzobest") {
				newType = type === "share&sell" ? "Share and Sell" : type;
				newType = type === "awuf4u" ? "awuf4U" : type;
				try {
					resBuy = await axios.post(
						`https://uzobestgsm.ng/api/v1/purchase_airtime`,
						{
							phone_number: phone?.split(" ")?.join(""),
							network_id:
								network === "9MOBILE"
									? 3
									: network === "GLO"
									? 4
									: network === "AIRTEL"
									? 2
									: 1,
							customer_reference: item_id,
							amount,
							airtime_type: newType,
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
								: ["pending", "processing"]?.includes(
										resBuy?.data?.status?.toLowerCase()
								  )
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
					if (
						!["pending", "processing"]?.includes(resErr?.status?.toLowerCase())
					) {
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
							type: "airtime",
							deviceProperties: req?.deviceInfo,
							properties: {
								phone: phone?.split(" ")?.join(""),
								network,
								amount: factorPrice,
								resData: resErr,
								dataRes: {
									code: ["pending", "processing"]?.includes(
										resErr?.status?.toLowerCase()
									)
										? 400
										: 300,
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
							description: `${network} Airtime Purchase`,
							code: ["pending", "processing"]?.includes(
								resErr?.status?.toLowerCase()
							)
								? 400
								: 300,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						// await SocketTransaction(
						// 	{ ...newTransactionFailed?._doc, user: req?.user },
						// 	req
						// );
						console.log({ errorAPI: resErr }, "airtime", nameType);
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
									path: `airtime-${nameType}`,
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
								? 400
								: 300,
							reference: resErr?.transaction_id
								? resErr?.transaction_id
								: item_id,
							msg: resErr?.response || resErr?.message,
						};
						resBuy = error?.response;
						console.log(
							{ error: error?.response, resErr, dataRes },
							nameType,
							"airtime side"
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
						`/airtime/buy`,
						{ phone: phone?.split(" ")?.join(""), network, amount },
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
							airtime: resBuy?.data,
							amount,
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
							type: "airtime",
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
							reference: resBuy?.data?.reference
								? resBuy?.data?.reference
								: item_id,
							statusText: resBuy?.data?.message
								? resBuy?.data?.message
								: "failed",
							description: `${network} Airtime purchase of NGN ${factorPrice} for ${phone
								?.split(" ")
								?.join("")}`,
							code: dataRes?.code ? dataRes?.code : 300,
						});

						newTransactionFailed?.save();
						console.log({ errorAPI: resBuy?.data }, "airtime");
						let er = resBuy?.data?.message || resBuy?.data?.msg;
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
						type: "airtime",
						properties: {
							network,
							amount,
							phone: phone?.split(" ")?.join(""),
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
						description: `${network} airtime purchase of NGN ${amount} for ${phone
							?.split(" ")
							?.join("")}`,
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

					console.log({ errorAPI: resErr, message: error?.message }, "airtime");
					let er = resErr?.error?.[0]?.msg || resErr?.message || error?.message;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.code,
						reference: item_id,
						error: [
							{
								param: `airtime-${nameType}`,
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
					`airtime-${nameType}`
				);

		var debitWallet =
				req?.userDomain === "test" ? wallet?.test_available : wallet?.available,
			actualAmount = factorPrice;

		if (nameType === "ringo") {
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

		var newTransaction = new TransactionModel({
			item_id,
			user: req?.user?._id,
			provider: nameType,
			type: "airtime",
			deviceProperties: req?.deviceInfo,
			properties: {
				phone: phone?.split(" ")?.join(""),
				network,
				amount: factorPrice,
				resData: resBuy?.data,
				dataRes,
				type,
			},
			amount: factorPrice,
			actualAmount,
			reference: dataRes?.reference || getUniquePasscode(10),
			statusText: dataRes?.msg || dataRes?.message || "success",
			description: `${network} Airtime purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for ${phone?.split(" ")?.join("")}`,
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
			description: `${network} airtime purchase`,
			item_id: wallet_item_id,
			domain: req?.userDomain,
			channel: req?.userAuth,
			deviceProperties: req?.deviceInfo,
			usage: "airtime",
		});

		await newHistory?.save();

		let settings = await SettingsModel.find(),
			commission = 1;

		if (settings?.length > 0) {
			if (network?.toLowerCase()?.includes("mtn"))
				commission =
					req?.user?.privilege === "standalone"
						? settings?.[0]?.mtnStandaloneCommission ||
						  settings?.[0]?.mtnCommission
						: req?.user?.privilege === "reseller"
						? settings?.[0]?.mtnResellerCommission ||
						  settings?.[0]?.mtnCommission
						: settings?.[0]?.mtnCommission;
			if (network?.toLowerCase()?.includes("glo"))
				commission =
					req?.user?.privilege === "standalone"
						? settings?.[0]?.gloStandaloneCommission ||
						  settings?.[0]?.gloCommission
						: req?.user?.privilege === "reseller"
						? settings?.[0]?.gloResellerCommission ||
						  settings?.[0]?.gloCommission
						: settings?.[0]?.gloCommission;
			if (network?.toLowerCase()?.includes("airtel"))
				commission =
					req?.user?.privilege === "standalone"
						? settings?.[0]?.airtelStandaloneCommission ||
						  settings?.[0]?.airtelCommission
						: req?.user?.privilege === "reseller"
						? settings?.[0]?.airtelResellerCommission ||
						  settings?.[0]?.airtelCommission
						: settings?.[0]?.airtelCommission;
			if (network?.toLowerCase()?.includes("9mobile"))
				commission =
					req?.user?.privilege === "standalone"
						? settings?.[0]?.mobile9StandaloneCommission ||
						  settings?.[0]?.mobile9Commission
						: req?.user?.privilege === "reseller"
						? settings?.[0]?.mobile9ResellerCommission ||
						  settings?.[0]?.mobile9Commission
						: settings?.[0]?.mobile9Commission;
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
			req?.userDomain === "test" ? wallet?.test_commission : wallet?.commission;

		var newHistory2 = new WalletHistory({
			transaction: newTransaction?._id,
			user: req?.user?._id,
			prevBalance: Number(debitComm),
			balance: Number(debitComm) + Number(returnValue),
			usage: "airtime",
			title: "commission",
			type: "credit",
			description: "airtime purchase",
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
		await PendingTransactionModel.deleteMany({ user: req?.user?._id });
		currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
		res.json({
			msg: `${network} Airtime purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for ${phone?.split(" ")?.join("")} ${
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
					  }
					: { ...newTransaction?._doc, user: req?.user },
		});
	} catch (error) {
		if (newHistory) {
			await WalletHistory.findByIdAndDelete(newHistory?._id);
			let update =
				req?.userDomain === "test"
					? {
							$inc: {
								test_available: Number(factorPrice),
								test_commission: -Number(returnValue),
							},
					  }
					: {
							$inc: {
								available: Number(factorPrice),
								commission: -Number(returnValue),
							},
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

export const generateAirtimePin = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();

		if (req?.user?.privilege !== "superadmin")
			if (usecase?.[0]?.airtimePin !== "enable")
				return ErrorResponse(
					res,
					400,
					"This service is currently not available, please try again later",
					"airtimePin"
				);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { name, network, amount, quantity, pin, callbackUrl, apiRefId } =
			req?.body;

		let networkArr = ["MTN", "AIRTEL", "GLO", "9MOBILE"];

		if (!networkArr?.includes(network?.toUpperCase()))
			return ErrorResponse(res, 400, "", "", [
				{
					msg: "Invalid network type",
					param: "network",
					suggesstions: networkArr,
				},
			]);

		let productCheck = await ProductModel.findOne({ name: "airtime pin" });

		var findPlanId = await CategoryModel.findOne({
			product: productCheck?._id,
			categoryId: { $regex: network, $options: "i" },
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
					"network"
				);

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);
		if (Number(quantity) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid quantity, kindly double check",
				"quantity"
			);

		try {
			var item_id = await getSerialNo(res, TransactionModel, "TN|A", {
				user: req?.user?._id,
				type: "airtime_pin",
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let nameType = "",
			resBuy,
			dataRes;
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("husmo")) {
			nameType = "husmo";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("datastation")) {
			nameType = "datastation";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("kvdata")) {
			nameType = "kvdata";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("uzobestgsm")) {
			nameType = "uzobestgsm";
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
		if (
			findPlanId?.biller?.billerId?.toLowerCase()?.includes("deluxeintricate")
		) {
			nameType = "deluxeintricate";
		}
		if (findPlanId?.biller?.billerId?.toLowerCase()?.includes("clubkonnect")) {
			nameType = "clubkonnect";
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
			["bello-ventures", "pearstelecom", "fordlink"]?.includes(
				findPlanId?.biller?.billerId?.toLowerCase()
			)
		) {
			nameType = findPlanId?.biller?.billerId?.toLowerCase();
		}
		// nameType = "frankeyconnect";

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

		if (nameType === "husmo") {
			try {
				var resp = await axios.get(
						`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
							req?.headers.host
						}/api/v1/biller/husmo`,
						{
							headers: {
								"Authorization": req.header("Authorization"),
								"InApp": req?.header("Authorization"),
								"frontend-source": req?.header("frontend-source"),
							},
						}
					),
					dataPin = resp?.data?.data?.recharge,
					returnedData = [
						...dataPin
							?.filter(
								item =>
									item?.network_name?.toUpperCase() === network?.toUpperCase()
							)
							?.map?.(item => item?.amount),
					];
				if (!returnedData?.includes(Number(amount)))
					return ErrorResponse(res, 400, null, null, [
						{
							msg: "Recharge pin amount invalid",
							param: "amount",
							suggesstions: returnedData,
						},
					]);
			} catch (error) {
				console.log({ error });
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}
		}
		if (
			[
				"rossytechs",
				"datastation",
				"datamesolution",
				"maskawasub",
				"kvdata",
				"gladtidingsdata",
				"uzobestgsm",
				"geodnatechsub",
				"bello-ventures",
				"fordlink",
			]?.includes(nameType)
		) {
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
					dataPin = resp?.data?.data?.recharge,
					returnedData = [
						...dataPin
							?.filter(
								item =>
									item?.network_name?.toUpperCase() === network?.toUpperCase()
							)
							?.map?.(item => item?.amount),
					];
				if (!returnedData?.includes(Number(amount)))
					return ErrorResponse(res, 400, null, null, [
						{
							msg: "Recharge pin amount invalid",
							param: "amount",
							suggesstions: returnedData,
						},
					]);
			} catch (error) {
				console.log({ error });
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}
		}

		var wallet = await WalletModel.findOne({ user: req?.user?._id }),
			factorPrice = Number(amount) * Number(quantity);
		if (nameType === "deluxeintricate")
			factorPrice = Number(amount * 10) * Number(quantity);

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

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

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

		if (nameType === "rossytechs") {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "rossytechs", $options: "i" },
			});
			try {
				var resp = await axios.get("https://rossytechs.com/api/user", {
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

		let frankeyconnectToken;
		if (nameType === "frankeyconnect") {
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

		// console.log({ frankeyconnectToken });

		let update1 =
			req?.userDomain === "test"
				? { $inc: { test_available: -Number(factorPrice) } }
				: { $inc: { available: -Number(factorPrice) } };
		await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);

		if (req?.userDomain === "live") {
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
					let product_id = 1;

					if (network?.toUpperCase() === "AIRTEL") product_id = 4;
					if (network?.toUpperCase() === "GLO") product_id = 2;
					if (network?.toUpperCase() === "9MOBILE") product_id = 3;
					resBuy = await axios.post(
						nameType === "chosen"
							? `https://thechosendata.com/api/topup/`
							: nameType === "husmo"
							? `https://husmodataapi.com/api/topup/`
							: nameType === "datastation"
							? `${
									envAlt?.datastationUrl ||
									process.env.DATASTATION_URL ||
									"https://datastation.com.ng"
							  }/api/topup/`
							: nameType === "rossytechs"
							? `https://rossytechs.com/api/topup/`
							: nameType === "kvdata"
							? `https://kvdata.net/api/topup/`
							: nameType === "gladtidingsdata"
							? `https://gladtidingsdata.com/api/topup/`
							: nameType === "geodnatechsub"
							? `https://geodnatechsub.com/api/topup/`
							: nameType === "bello-ventures"
							? `https://bello-ventures.com/api/topup/`
							: nameType === "fordlink"
							? `https://fordlink.net/api/topup/`
							: nameType === "uzobestgsm"
							? `https://uzobestgsm.com/api/topup/`
							: nameType === "datamesolution"
							? `https://datamesolution.com/api/topup/`
							: nameType === "maskawasub"
							? `https://maskawasub.com/api/topup/`
							: `https://www.rpidatang.com/api/topup/`,
						{
							network: product_id,
							quantity: Number(quantity),
							network_amount: dataPin
								?.filter(
									item =>
										item?.network_name?.toUpperCase() === network?.toUpperCase()
								)
								?.find?.(item => Number(item?.amount) === Number(amount))?.id,
							name_on_card: name,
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
					console.log({ resBuy: resBuy?.data });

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
							airtime_pin: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
							nameOnCard: name,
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
						console.log({ errorAPI: resBuy?.data }, "airtime_pin", nameType);
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "airtime_pin",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								network,
								network_amount: amount,
								quantity,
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
							description: `${network} Airtime pin purchase of NGN ${factorPrice} for quantity ${quantity}`,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						let er = resBuy?.data?.api_response;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime_pin-${nameType}`,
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

					console.log({ airtime_pin: resBuy?.data }, nameType);
				} catch (error) {
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update1 =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					let resErr = error.response?.data;
					console.log({ errorAPI: resErr }, "airtime_pin", nameType);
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
						let message = resErr?.api_response?.split(". ");
						dataRes = {
							code:
								resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
							reference: resErr?.data?.ident,
							message: Array.isArray(message)
								? message?.[0] || message?.toString()
								: resErr?.api_response || "failed",
						};
					}
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "airtime_pin",
						transactionType: findPlanId?.categoryId,
						deviceProperties: req?.deviceInfo,
						properties: {
							network_amount: amount,
							quantity,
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
						statusText: resErr?.error
							? Array?.isArray(resErr?.error?.[0])
								? resErr?.error?.[0]
								: resErr?.error
							: dataRes?.message
							? dataRes?.message
							: "failed",
						code:
							nameType === "chosen"
								? resErr?.code === 424
									? 300
									: 400
								: dataRes?.code,
						description: `${network} Airtime pin purchase of NGN ${factorPrice} for  quantity:${quantity}`,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					let er = resErr?.error
						? Array?.isArray(resErr?.error?.[0])
							? resErr?.error?.[0]
							: resErr?.error
						: error?.message
						? error?.message
						: error;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					return ErrorResponse(res, 400, null, null, null, {
						code: resErr?.data?.Status?.toLowerCase() === "pending" ? 400 : 300,
						reference: item_id,
						error: [
							{
								param: `airtime_pin-${nameType}`,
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
			if (["frankeyconnect"]?.includes(nameType)) {
				try {
					let product_id = 1,
						plan_type = 2;

					if (network?.toUpperCase() === "MTN") {
						if (Number(amount) === 100) plan_type = 2;
						if (Number(amount) === 200) plan_type = 12;
						if (Number(amount) === 500) plan_type = 13;
						if (Number(amount) === 1000) plan_type = 14;
					}
					if (network?.toUpperCase() === "AIRTEL") {
						product_id = 2;
						if (Number(amount) === 100) plan_type = 15;
						if (Number(amount) === 200) plan_type = 16;
						if (Number(amount) === 500) plan_type = 17;
						if (Number(amount) === 1000) plan_type = 18;
					}
					if (network?.toUpperCase() === "GLO") {
						product_id = 3;
						if (Number(amount) === 100) plan_type = 19;
						if (Number(amount) === 200) plan_type = 20;
						if (Number(amount) === 500) plan_type = 21;
						if (Number(amount) === 1000) plan_type = 22;
					}
					if (network?.toUpperCase() === "9MOBILE") {
						product_id = 4;
						if (Number(amount) === 100) plan_type = 23;
						if (Number(amount) === 200) plan_type = 24;
						if (Number(amount) === 500) plan_type = 25;
						if (Number(amount) === 1000) plan_type = 26;
					}
					resBuy = await axios.post(
						`https://frankeyconnect.com/api/recharge_card`,
						{
							network: product_id,
							quantity: Number(quantity),
							plan_type,
							card_name: name,
						},
						{
							headers: {
								Authorization: `Token ${frankeyconnectToken}`,
							},
						}
					);
					console.log({ resBuy: resBuy?.data });

					let message = resBuy?.data?.response || resBuy?.data?.message;
					dataRes = {
						code:
							resBuy?.data?.status?.toLowerCase() === "success"
								? 200
								: resBuy?.data?.status === "fail" || !resBuy?.data?.status
								? 300
								: 400,
						reference: resBuy?.data?.["request-id"],
						message: message || resBuy?.data?.status || "success",
						msg: message || resBuy?.data?.status || "success",
					};

					console.log(
						{
							airtime_pin: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
							nameOnCard: name,
						},
						nameType
					);

					if (resBuy?.data?.status?.toLowerCase() === "fail") {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						console.log({ errorAPI: resBuy?.data }, "airtime_pin", nameType);
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "airtime_pin",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								network,
								network_amount: amount,
								quantity,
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
							description: `${network} Airtime pin purchase of NGN ${factorPrice} for quantity ${quantity}`,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						let er = resBuy?.data?.api_response;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime_pin-${nameType}`,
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

					console.log({ airtime_pin: resBuy?.data }, nameType);
				} catch (error) {
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update1 =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					let resErr = error.response?.data;
					console.log({ errorAPI: resErr }, "airtime_pin", nameType);
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "airtime_pin",
						transactionType: findPlanId?.categoryId,
						deviceProperties: req?.deviceInfo,
						properties: {
							network_amount: amount,
							quantity,
							name_on_card: name,
							network,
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
						reference:
							nameType === "chosen"
								? resErr?.reference
									? resErr?.reference
									: dataRes?.reference
								: item_id,
						statusText: resErr?.error
							? resErr?.error
							: dataRes?.message
							? dataRes?.message
							: "failed",
						code: 300,
						description: `${network} Airtime pin purchase of NGN ${factorPrice} for  quantity:${quantity}`,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					let er = resErr?.error
						? resErr?.error
						: error?.message
						? error?.message
						: error;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					return ErrorResponse(res, 400, null, null, null, {
						code: 300,
						reference: item_id,
						error: [
							{
								param: `airtime_pin-${nameType}`,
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

			if (["legitdataway", "pearstelecom"]?.includes(nameType)) {
				try {
					let product_id = 1,
						plan_type = 2;

					if (network?.toUpperCase() === "MTN") {
						if (Number(amount) === 100) plan_type = 1;
						if (Number(amount) === 200) plan_type = 2;
						if (Number(amount) === 500) plan_type = 3;
						// if (Number(amount) === 1000) plan_type = 14;
					}
					if (network?.toUpperCase() === "AIRTEL") {
						product_id = 2;
						if (Number(amount) === 100) plan_type = 7;
						if (Number(amount) === 200) plan_type = 8;
						if (Number(amount) === 500) plan_type = 9;
						// if (Number(amount) === 1000) plan_type = 18;
					}
					if (network?.toUpperCase() === "GLO") {
						product_id = 3;
						if (Number(amount) === 100) plan_type = 4;
						if (Number(amount) === 200) plan_type = 5;
						if (Number(amount) === 500) plan_type = 6;
						// if (Number(amount) === 1000) plan_type = 22;
					}
					if (network?.toUpperCase() === "9MOBILE") {
						product_id = 4;
						if (Number(amount) === 100) plan_type = 10;
						if (Number(amount) === 200) plan_type = 11;
						if (Number(amount) === 500) plan_type = 12;
						// if (Number(amount) === 1000) plan_type = 26;
					}
					resBuy = await axios.post(
						nameType === "pearstelecom"
							? `https://pearstelecoms.com/api/recharge_card`
							: `https://legitdataway.com/api/recharge_card`,
						{
							network: product_id,
							quantity: Number(quantity),
							plan_type,
							card_name: name,
						},
						{
							headers: {
								Authorization: `Token ${legitdatawayToken?.AccessToken}`,
							},
						}
					);
					console.log({ resBuy: resBuy?.data });

					let message = resBuy?.data?.response || resBuy?.data?.message;
					dataRes = {
						code:
							resBuy?.data?.status?.toLowerCase() === "success"
								? 200
								: resBuy?.data?.status === "fail" || !resBuy?.data?.status
								? 300
								: 400,
						reference: resBuy?.data?.["request-id"],
						message: message || resBuy?.data?.status || "success",
						msg: message || resBuy?.data?.status || "success",
					};

					console.log(
						{
							airtime_pin: resBuy?.data,
							amount: factorPrice,
							email: req?.user?.email,
							nameOnCard: name,
						},
						nameType
					);

					if (resBuy?.data?.status?.toLowerCase() === "fail") {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						console.log({ errorAPI: resBuy?.data }, "airtime_pin", nameType);
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "airtime_pin",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								network,
								network_amount: amount,
								quantity,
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
							description: `${network} Airtime pin purchase of NGN ${factorPrice} for quantity ${quantity}`,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						let er = resBuy?.data?.api_response;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime_pin-${nameType}`,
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

					console.log({ airtime_pin: resBuy?.data }, nameType);
				} catch (error) {
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update1 =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					let resErr = error.response?.data;
					console.log({ errorAPI: resErr }, "airtime_pin", nameType);
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "airtime_pin",
						transactionType: findPlanId?.categoryId,
						deviceProperties: req?.deviceInfo,
						properties: {
							network_amount: amount,
							quantity,
							name_on_card: name,
							network,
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
						reference:
							nameType === "chosen"
								? resErr?.reference
									? resErr?.reference
									: dataRes?.reference
								: item_id,
						statusText: resErr?.error
							? resErr?.error
							: dataRes?.message
							? dataRes?.message
							: "failed",
						code: 300,
						description: `${network} Airtime pin purchase of NGN ${factorPrice} for  quantity:${quantity}`,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					let er = resErr?.error
						? resErr?.error
						: error?.message
						? error?.message
						: error;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					return ErrorResponse(res, 400, null, null, null, {
						code: 300,
						reference: item_id,
						error: [
							{
								param: `airtime_pin-${nameType}`,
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

			if (["deluxeintricate"]?.includes(nameType)) {
				try {
					let product_id = `${network?.toUpperCase()}${amount}`,
						newItemId = item_id?.replace(/[_]/g, "")?.replace(/[|]/g, "");
					resBuy = await axios.post(
						`https://api.deluxeintricate.com/v1/initiate/index`,
						{
							product_code: product_id,
							packs: Number(quantity),
							txn_ref: newItemId,
							product: "recharge_card",
							customer_email: req?.user?.email,
						},
						{
							headers: {
								Accesstoken: `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.DELUXEINTRICATE_KEY
								}`,
							},
						}
					);
					console.log({
						resBuy: resBuy?.data,
						txn_ref: newItemId,
					});

					let message = resBuy?.data?.response;
					dataRes = {
						code:
							resBuy?.data?.data?.status?.toLowerCase() === "success"
								? 200
								: resBuy?.data?.data?.status?.toLowerCase() === "pending"
								? 400
								: 300,
						reference: resBuy?.data?.data?.txn_ref,
						message: message
							? message?.[0]
							: message || resBuy?.data?.data?.status || "success",
						msg: message
							? message?.[0]
							: message || resBuy?.data?.data?.status || "success",
					};

					console.log(
						{
							airtime_pin: resBuy?.data,
							airtime_pin2: resBuy?.data?.data,
							amount: factorPrice,
							email: req?.user?.email,
							nameOnCard: name,
						},
						nameType
					);

					if (resBuy?.data?.status?.toLowerCase() === "failed") {
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);
						console.log({ errorAPI: resBuy?.data }, "airtime_pin", nameType);
						var newTransactionFailed = new TransactionModel({
							item_id,
							provider: nameType,
							user: req?.user?._id,
							type: "airtime_pin",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								network,
								network_amount: amount,
								quantity,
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
							description: `${network} Airtime pin purchase of NGN ${factorPrice} for quantity ${quantity}`,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						let er = resBuy?.data?.response || resBuy?.data?.status;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						return ErrorResponse(res, 400, null, null, null, {
							code: dataRes?.code,
							reference: item_id,
							error: [
								{
									param: `airtime_pin-${nameType}`,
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

					console.log({ airtime_pin: resBuy?.data }, nameType);
				} catch (error) {
					// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });
					let update1 =
						req?.userDomain === "test"
							? { $inc: { test_available: Number(factorPrice) } }
							: { $inc: { available: Number(factorPrice) } };
					await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update1);
					let resErr = error.response?.data;
					console.log({ errorAPI: resErr }, "airtime_pin", nameType);
					var newTransactionFailed = new TransactionModel({
						item_id,
						provider: nameType,
						user: req?.user?._id,
						type: "airtime_pin",
						transactionType: findPlanId?.categoryId,
						deviceProperties: req?.deviceInfo,
						properties: {
							network_amount: amount,
							quantity,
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
						statusText: resErr?.error
							? Array?.isArray(resErr?.error?.[0])
								? resErr?.error?.[0]
								: resErr?.error
							: dataRes?.message
							? dataRes?.message
							: "failed",
						code: 300,
						description: `${network} Airtime pin purchase of NGN ${factorPrice} for  quantity:${quantity}`,
						apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
						callbackUrl:
							callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
					});
					newTransactionFailed?.save();

					let er = resErr?.error
						? Array?.isArray(resErr?.error?.[0])
							? resErr?.error?.[0]
							: resErr?.error
						: error?.message
						? error?.message
						: error;
					await PendingTransactionModel.deleteMany({ user: req?.user?._id });
					return ErrorResponse(res, 400, null, null, null, {
						code: 300,
						reference: item_id,
						error: [
							{
								param: `airtime_pin-${nameType}`,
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

				let product_id = "01";

				if (network?.toUpperCase() === "AIRTEL") product_id = "04";
				if (network?.toUpperCase() === "GLO") product_id = "02";
				if (network?.toUpperCase() === "9MOBILE") product_id = "03";
				try {
					resBuy = await axios.get(
						`https://www.nellobytesystems.com/APIEPINV1.asp?UserID=${
							tokenBiller?.apiKey || process.env.CLUBKONNECT_USERID
						}&APIKey=${
							tokenBiller?.secondApiKey || process.env.CLUBKONNECT_API_KEY
						}&MobileNetwork=${product_id}&Value=${amount}&Quantity=${quantity}${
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
						config: resBuy?.config,
					};
					console.log({ airtime_pin: data, dataRes, resBuy: resBuy?.data });
					if (data?.status !== "ORDER_RECEIVED") {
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
							type: "airtime_pin",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								network_amount: amount,
								quantity,
								name_on_card: name,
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
							description: `${network} Airtime pin purchase of NGN ${factorPrice} for  quantity:${quantity}`,
							code: dataRes?.code,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resBuy?.data }, "airtime_pin", nameType);
						let er = resBuy?.data?.status;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									param: `airtime_pin-${nameType}`,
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
						// let wallet2 = await WalletModel.findOne({ user: req?.user?._id });

						let update1 =
							req?.userDomain === "test"
								? { $inc: { test_available: Number(factorPrice) } }
								: { $inc: { available: Number(factorPrice) } };
						await WalletModel.findOneAndUpdate(
							{ user: req?.user?._id },
							update1
						);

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
							type: "airtime_pin",
							transactionType: findPlanId?.categoryId,
							deviceProperties: req?.deviceInfo,
							properties: {
								network_amount: amount,
								quantity,
								name_on_card: name,
								network,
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
							description: `${network} Airtime pin purchase of NGN ${factorPrice} for  quantity:${quantity}`,
							apiRefId: apiRefId && req?.userAuth === "api" ? apiRefId : "",
							callbackUrl:
								callbackUrl && req?.userAuth === "api" ? callbackUrl : "",
						});
						newTransactionFailed?.save();

						console.log({ errorAPI: resErr }, "airtime_pin", nameType);
						let er = resErr?.status || error?.message || error;
						await PendingTransactionModel.deleteMany({ user: req?.user?._id });
						currentUsers = DeleteData(currentUsers, req?.user?._id?.toString());
						return ErrorResponse(res, 400, null, null, null, {
							code: newTransactionFailed?.code,
							reference: item_id,
							error: [
								{
									path: `airtime_pin-${nameType}`,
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
							"airtime_pin side"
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
					`airtime_pin-${nameType}`
				);

		var debitWallet =
				req?.userDomain === "test" ? wallet?.test_available : wallet?.available,
			frankeyPin;

		if (
			["legitdataway", "frankeyconnect", "pearstelecom"]?.includes(nameType)
		) {
			let serial = resBuy?.data?.serial?.split(",");
			let pin = resBuy?.data?.pin?.split(",");
			frankeyPin = serial?.map((it, i) => {
				return {
					serial: it,
					pin: pin?.[i],
				};
			});
		}

		var newTransaction = new TransactionModel({
			item_id,
			user: req?.user?._id,
			provider: nameType,
			type: "airtime_pin",
			deviceProperties: req?.deviceInfo,
			properties: {
				network_amount: amount,
				quantity,
				name_on_card: name,
				network,
				amount: factorPrice,
				resData: resBuy?.data,
				dataRes,
				data_pin: ["frankeyconnect", "legitdataway", "pearstelecom"]?.includes(
					nameType
				)
					? frankeyPin
					: resBuy?.data?.data_pin || resBuy?.data?.data?.recharge_card,
			},
			amount: factorPrice,
			reference: dataRes?.reference || getUniquePasscode(10),
			statusText: dataRes?.msg || dataRes?.message || "success",
			description: `${network} Airtime pin purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for quantity: ${quantity}`,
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
			usage: "airtime_pin",
		});

		await newHistory?.save();

		let settings = await SettingsModel.find(),
			commission = 1;

		if (settings?.length > 0) {
			if (network?.toLowerCase()?.includes("mtn"))
				commission =
					req?.user?.privilege === "standalone"
						? settings?.[0]?.mtnCardStandaloneCommission ||
						  settings?.[0]?.mtnCardCommission
						: req?.user?.privilege === "reseller"
						? settings?.[0]?.mtnCardResellerCommission ||
						  settings?.[0]?.mtnCardCommission
						: settings?.[0]?.mtnCardCommission;
			if (network?.toLowerCase()?.includes("glo"))
				commission =
					req?.user?.privilege === "standalone"
						? settings?.[0]?.gloCardStandaloneCommission ||
						  settings?.[0]?.gloCardCommission
						: req?.user?.privilege === "reseller"
						? settings?.[0]?.gloCardResellerCommission ||
						  settings?.[0]?.gloCardCommission
						: settings?.[0]?.gloCardCommission;
			if (network?.toLowerCase()?.includes("airtel"))
				commission =
					req?.user?.privilege === "standalone"
						? settings?.[0]?.airtelCardStandaloneCommission ||
						  settings?.[0]?.airtelCardCommission
						: req?.user?.privilege === "reseller"
						? settings?.[0]?.airtelCardResellerCommission ||
						  settings?.[0]?.airtelCardCommission
						: settings?.[0]?.airtelCardCommission;
			if (network?.toLowerCase()?.includes("9mobile"))
				commission =
					req?.user?.privilege === "standalone"
						? settings?.[0]?.mobile9CardStandaloneCommission ||
						  settings?.[0]?.mobile9CardCommission
						: req?.user?.privilege === "reseller"
						? settings?.[0]?.mobile9CardResellerCommission ||
						  settings?.[0]?.mobile9CardCommission
						: settings?.[0]?.mobile9CardCommission;
		}

		var returnValue = (Number(commission) / 100) * Number(factorPrice);

		try {
			var commission_item_id = await getSerialNo(res, WalletHistory, "WH|C", {
				user: req?.user?._id,
				title: "commission",
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message, "model");
		}

		var debitComm =
			req?.userDomain === "test" ? wallet?.test_commission : wallet?.commission;

		var newHistory2 = new WalletHistory({
			transaction: newTransaction?._id,
			user: req?.user?._id,
			prevBalance: Number(debitComm),
			balance: Number(debitComm) + Number(returnValue),
			usage: "airtime_pin",
			title: "commission",
			type: "credit",
			description: "airtime pin purchase",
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
		await PendingTransactionModel.deleteMany({ user: req?.user?._id });
		res.json({
			msg: `${network} Airtime pin purchase of NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for quantity: ${quantity} successful`,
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
};

export const FilterAirtimeCurrent = () => {
	currentUsers = currentUsers?.filter(
		it => moment.duration(moment(it?.time).diff(moment())).asMinutes() > 5
	);
};
