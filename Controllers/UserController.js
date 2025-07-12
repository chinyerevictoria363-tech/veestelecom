import bcrypt from "bcryptjs";
import moment from "moment";
import { validationResult } from "express-validator";
import {
	APIfeatures,
	ErrorResponse,
	getUniquePasscode,
	pagination,
} from "../Middlewares/ClassExports.cjs";
import UserModel from "../Models/UserModel.js";
import LoginModel from "../Models/LoginModel.js";
import jwt from "jsonwebtoken";
import ContentModel from "../Models/ContentModel.js";
import { removeGeneral } from "../Routes/FileUpload.js";
import { EmailGmail } from "../Middlewares/Mailer.js";
import WalletModel from "../Models/WalletModel.js";
import axios from "axios";
import TransactionModel from "../Models/TransactionModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import { isValidObjectId } from "../Middlewares/Auth.js";
import UseCaseModel from "../Models/UseCaseModel.js";
import JwtToken from "../Models/JwtToken.js";
import ReferralModel from "../Models/ReferralModel.js";
import ManualAccountModel from "../Models/ManualAccountModel.js";
import ActivityModel from "../Models/ActivityModel.js";
import { client } from "../Server.js";
import CgBalanceModel from "../Models/CgBalanceModel.js";
import {
	fetchInBatchesWithCursor,
	Paginator,
} from "../Middlewares/Paginator.js";
import BillerModel from "../Models/BillerModel.js";
import { getSerialNo } from "./DataController.js";
import EnvAlt from "../Models/EnvAlt.js";
import { mainTimeChecker } from "../Middlewares/RateLimiter.js";
import crypto from "crypto";
import hibase32 from "hi-base32";
import { TOTP } from "otpauth";
import QRCode from "qrcode";
const { encode } = hibase32;

export const RegisterUser = async (req, res) => {
	try {
		var usecase = await UseCaseModel.find();

		if (usecase?.[0]?.registration !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"registration"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { firstName, lastName, email, telephone, password, referral } =
			req.body;

		console.log({ body: req?.body });

		let errArr = [];

		if (!validateEmail(email))
			errArr.push({ msg: "Invalid email", param: "email" });

		const checkEmail = await UserModel.findOne({ email: email?.toLowerCase() });
		if (checkEmail) errArr.push({ msg: "Email exist", param: "email" });

		const checkTelephone = await UserModel.findOne({
			telephone: telephone?.replace(/" "/g, ""),
		});
		if (checkTelephone)
			errArr.push({ msg: "Telephone number exist", param: "telephone" });

		if (password.length < 6)
			errArr.push({
				msg: `${password}, Password length required of minimum length of 6...`,
				param: "password",
			});

		if (
			!/\d/.test(password) ||
			!/[`!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~]/.test(password)
		)
			errArr.push({
				msg: `${password}, Password must have at least a number and a special character`,
				param: "password",
			});

		if (
			["itzdave400@gmail.com", "adebiyifeyisayo34@gmail.com"]?.includes(
				email?.toLowerCase()
			)
		)
			errArr.push({
				msg: `Registration could not be completed at the moment, please try again later`,
				param: "email",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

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
					"Request could not be completed at the moment, please try again later",
					"reference"
				);
			}
		}

		var newUser, token, referralCode;
		do {
			token = getUniquePasscode(5);

			var checkToken = await UserModel.findOne({ token });
		} while (checkToken);
		do {
			referralCode = getUniquePasscode(5, "a");

			var checkReferral = await UserModel.findOne({
				referralCode: referralCode?.toUpperCase(),
			});
		} while (checkReferral);

		// Create salt && hash
		// Encrypt password
		let salt = await bcrypt.genSalt(12);
		// Save password
		let savePassword = await bcrypt.hash(password, salt);
		// Save data in database

		let datumm = {
			firstName,
			lastName,
			email: email?.toLowerCase(),
			telephone: telephone?.replace(/" "/g, ""),
			password: savePassword,
			referralCode: referralCode?.toUpperCase(),
		};

		newUser = new UserModel(
			usecase?.[0]?.otpRegistration !== "enable"
				? {
						...datumm,
						isEmailVerified: true,
						status: true,
						statusText: "activated",
						case: "direct",
				  }
				: { ...datumm, token }
		);

		await newUser.save();
		if (usecase?.[0]?.otpRegistration === "enable") {
			try {
				let mailSend = await mailProcessUser({
					...newUser?._doc,
					fullname: `${lastName} ${firstName}`,
				});

				if (!mailSend && typeof mailSend !== "undefined")
					return ErrorResponse(res, 400, "Technical issue with mailing system");
			} catch (error) {
				await UserModel.findByIdAndDelete(newUser?._id);
				await WalletModel.findByIdAndDelete(newWallet?._id);

				console.log({ error: error.message });
				if (error) return ErrorResponse(res, 400, error.message, "mail");
			}
		}
		if (usecase?.[0]?.otpRegistration !== "enable") {
			try {
				var levelCheck = 1;
				do {
					var wallet_id =
						levelCheck === 1
							? telephone
									?.replace(/" "/g, "")
									?.slice(telephone?.replace(/" "/g, "")?.length - 10)
							: getUniquePasscode(10);

					var checkWalletId = await WalletModel.findOne({ wallet_id });
					levelCheck = levelCheck + 1;
				} while (checkWalletId);

				var newWallet = new WalletModel({
					user: newUser?._id,
					wallet_id,
				});
				await newWallet.save();
			} catch (error) {
				await WalletModel.findByIdAndDelete(newWallet?._id);
				await UserModel.findByIdAndDelete(newUser?._id, { new: true });
				console.log({ error: error.message });
				if (error) return ErrorResponse(res, 400, error.message, "wallet");
			}

			// if (process.env?.MONNIFY_SECRET_KEY) {
			// 	try {
			// 		var resAuth = await axios.post(
			// 			`/api/v1/auth/login`,
			// 			{},
			// 			{
			// 				baseURL: process?.env?.MONNIFY_API_ENDPOINT,
			// 				auth: {
			// 					username: process?.env?.MONNIFY_API_KEY,
			// 					password: process?.env?.MONNIFY_SECRET_KEY,
			// 				},
			// 			}
			// 		);
			// 	} catch (error) {
			// 		console.log({ error: error.message });
			// 		console.log({ errorAPIMonnify: error.response?.data });
			// 	}
			// }

			// if (process.env?.MONNIFY_SECRET_KEY) {
			// 	try {
			// 		let data = {
			// 			accountReference: wallet_id,
			// 			accountName: `${newUser?.lastName} ${newUser?.firstName}`,
			// 			currencyCode: "NGN",
			// 			contractCode: process?.env?.MONNIFY_CONTRACT_CODE,
			// 			customerEmail: newUser?.email,
			// 			customerName: `${newUser?.lastName} ${newUser?.firstName}`,
			// 			getAllAvailableBanks: true,
			// 		};

			// 		var resMon = await axios.post(
			// 			`/api/v2/bank-transfer/reserved-accounts`,
			// 			data,
			// 			{
			// 				baseURL: process?.env?.MONNIFY_API_ENDPOINT,
			// 				headers: {
			// 					Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
			// 				},
			// 			}
			// 		);
			// 	} catch (error) {
			// 		console.log({ error: error.message });
			// 		console.log({ errorAPIMonnify: error.response?.data });
			// 	}
			// }

			let envAltMain = await EnvAlt.find({}),
				envAlt = envAltMain[0];

			let billerBudKey =
				envAlt?.budpaySecretKey || process?.env?.BUDPAY_SECRET_KEY;

			if (billerBudKey) {
				try {
					let data = {
						last_name: newUser?.lastName,
						first_name: newUser?.firstName,
						phone: newUser?.telephone,
						email: newUser?.email,
					};

					var resCustomer = await axios.post(`/customer`, data, {
						baseURL:
							envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${billerBudKey}`,
						},
					});

					var resBudpay = await axios.post(
						`/dedicated_virtual_account`,
						{ customer: resCustomer?.data?.data?.customer_code },
						{
							baseURL:
								envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
							headers: {
								Authorization: `Bearer ${billerBudKey}`,
							},
						}
					);

					await WalletModel.findOneAndUpdate(
						{ user: newUser?._id },
						{ budpayAccount: resBudpay?.data?.data }
					);
				} catch (error) {
					console.log({ error: error.message });
					console.log({ errorBudpay: error.response?.data });
				}
			}

			await UserModel.findByIdAndUpdate(
				newUser?._id,
				{ wallet: newWallet?._id },
				{ new: true }
			);
		}

		if (referral) {
			let findReferral = await UserModel.findOne({
				referralCode: referral?.toUpperCase(),
			});

			if (findReferral) {
				let newRefer = new ReferralModel({
					user: newUser?._id,
					referee: findReferral?._id,
				});

				await newRefer?.save();
			}
		}

		let findAdmin = await UserModel.find({
			isAdmin: true,
			email: { $nin: ["ifeoluwabk4ever@gmail.com"] },
		});

		let sendEmails = findAdmin?.map(item => item?.email);

		if (sendEmails?.length > 0) {
			try {
				await mailProcessUser({
					...newUser?._doc,
					fullname: `${lastName} ${firstName}`,
					email: sendEmails,
					type: "new_reg_user",
					subject: "New User Notification",
					Cemail: newUser?.email,
				});
			} catch (error) {}
		}

		console.log({ token, email }, "registration");
		res.status(201).json({
			status: "Okay",
			msg: `Welcome ${lastName} ${firstName}${
				usecase?.[0]?.otpRegistration !== "enable"
					? "please login to continue"
					: ", please visit your mail to verify your account"
			}`,
			data: usecase?.[0]?.otpRegistration,
		});
	} catch (error) {
		if (usecase?.[0]?.otpRegistration !== "enable") {
			// if (process.env?.MONNIFY_SECRET_KEY) {
			// if (resMon?.data?.responseBody) {
			// 	await axios.delete(
			// 		`/api/v1/bank-transfer/reserved-accounts/reference/${newWallet?.wallet_id}`,
			// 		{
			// 			baseURL: process?.env?.MONNIFY_API_ENDPOINT,
			// 			headers: {
			// 				Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
			// 			},
			// 		}
			// 	);
			// }
			// }
		}
		console.log(error.message);
		await UserModel.findByIdAndDelete(newUser?._id);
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

// @route POST /api/v1.1/user/login
// @desc Login User
// @access Public User
export const LoginUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		// local-password @Pass4019

		let { email, password } = req.body;

		let userData = await UserModel.findOne({
			$or: [{ telephone: email }, { email: email?.toLowerCase() }],
		});

		// If no user in db
		if (!userData) {
			return ErrorResponse(res, 400, "Email/Telephone does not exist", "email");
		}

		// If no user in db
		if (!userData.isEmailVerified) {
			return ErrorResponse(
				res,
				400,
				"Please verify your email to continue...",
				"email"
			);
		}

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
					"Request could not be completed at the moment, please try again later",
					"reference"
				);
			}
		}

		// Know user found by email, comparing password
		let isMatch = await bcrypt.compare(password, userData.password);
		let findLogin = await LoginModel.findOne({ user: userData?._id });

		if (findLogin && !findLogin?.status) {
			if (moment(findLogin?.duration).diff(moment(), "m") <= 0) {
				await LoginModel.findByIdAndUpdate(
					findLogin?._id,
					{
						attempt: 0,
						status: true,
						statusText: "active",
						duration: null,
						no_of_suspension: findLogin?.no_of_suspension + 1,
					},
					{ new: true }
				);
			} else {
				return ErrorResponse(
					res,
					400,
					`Your account is currently suspended due to too many attempt... try again in ${coundownTimer(
						findLogin?.duration
					)}. Or you contact admin for a resolution`,
					"login"
				);
			}
		}

		// If error
		if (!isMatch) {
			if (findLogin) {
				await LoginModel.findByIdAndUpdate(
					findLogin?._id,
					{
						attempt: findLogin?.attempt + 1,
					},
					{ new: true }
				);
			} else {
				findLogin = new LoginModel({
					user: userData?._id,
					userPath: "User",
					attempt: 1,
				});

				await findLogin.save();
			}

			if (Number(findLogin?.attempt) + 1 >= 5) {
				await LoginModel.findByIdAndUpdate(
					findLogin?._id,
					{
						status: false,
						statusText: "suspended",
						duration: moment().add(3, "h"),
					},
					{ new: true }
				);
				return ErrorResponse(
					res,
					400,
					`Your account is currently suspended due to too many attempt... try again in ${coundownTimer(
						moment().add(3, "h")
					)}. Or you contact admin for a resolution`,
					"login"
				);
			} else
				return ErrorResponse(
					res,
					400,
					`Invalid password...${
						5 - (findLogin?.attempt + 1)
					} attempt remaining`,
					"password"
				);
		}

		if (req?.userAuth === "webadmin")
			if (!userData?.isAdmin)
				return ErrorResponse(res, 400, `Unauthorised user..`, "user");

		// If login success, create accesstoken
		const accesstoken = createUserToken(
			{
				id: userData._id,
				expAt: moment().add(1, "d"),
			},
			null,
			userData?.is2FAEnabled
		);

		let upd = {},
			base32_secret = "";
		upd = { ...upd, lastVisited: Date.now() };

		if (userData?.is2FAEnabled === "enable") {
			if (userData?.is2FAType !== "authenticator") {
				if (userData?.is2FAType === "telephone")
					if (!process.env.TWILIO_ACCOUNT_SID)
						return ErrorResponse(
							res,
							400,
							"Service is not available at the moment, please try again later"
						);
				do {
					base32_secret = getUniquePasscode(6);

					var checkToken = await UserModel.findOne({
						is2FASecret: base32_secret,
					});
				} while (checkToken);

				// if (userData?.is2FAType === "telephone") {
				// 	try {
				// 		const message = await twilioClient.messages.create({
				// 			body: `Welcome, to proceed with login on your account use this code: ${base32_secret}`,
				// 			to: userData?.telephone || "",
				// 			from: process.env.TWILIO_PHONE,
				// 		});
				// 		console.log({ twilio: message });
				// 	} catch (error) {
				// 		// You can implement your fallback code here
				// 		let message = "Unknown Error";
				// 		if (error instanceof Error) message = error.message;
				// 		console.log({ mess: message, error });
				// 		if (error) return ErrorResponse(res, 400, message);
				// 	}
				// }
				if (userData?.is2FAType === "mail") {
					try {
						let mailSend = await mailProcessUser({
							fullname:
								userData?.companyName ||
								`${userData?.lastName || ""} ${userData?.firstName || ""}`,
							subject: "2FA Authentication",
							email: userData?.email || "",
							privilege: userData?.privilege,
							token: base32_secret,
							type: "2fa",
							keyword: "authenticating",
						});

						if (!mailSend && typeof mailSend !== "undefined")
							return ErrorResponse(
								res,
								400,
								"Technical issue with mailing system"
							);
					} catch (error) {
						console.log({ error: error.message });
						if (error) return ErrorResponse(res, 400, error.message, "mail");
					}
				}
				upd = {
					...upd,
					is2FASecret: base32_secret,
				};
			}
		} else {
			await LoginModel.findOneAndUpdate(
				{ user: userData?._id },
				{ attempt: 0 },
				{ new: true }
			);
			console.log({ reqAuth: req?.userAuth, body: { email } });
			let userJwt = await JwtToken.findOne({
				user: userData?._id,
				// channel: req?.userAuth,
			});

			if (userJwt) {
				await JwtToken.findByIdAndUpdate(
					userJwt?._id,
					{
						token: accesstoken,
						channel: req?.userAuth,
						deviceProperties: req?.deviceInfo,
					},
					{ new: true }
				);
			} else {
				let newJwt = new JwtToken({
					user: userData?._id,
					token: accesstoken,
					channel: req?.userAuth,
					deviceProperties: req?.deviceInfo,
				});

				await newJwt.save();
			}
		}
		await UserModel.findOneAndUpdate({ _id: userData._id }, upd);
		let newActivity = new ActivityModel({
			user: userData?._id,
			message:
				userData?.is2FAEnabled === "enable"
					? `Login Attempt`
					: `Successful Login`,
			reference: userData?._id,
			IdPath: "User",
			deviceProperties: req?.deviceInfo,
			isAdmin: userData?.isAdmin && req?.userAuth === "webadmin",
			data: { body: req?.body, headers: req?.headers },
		});

		await newActivity?.save();

		let user = await UserModel.findById(userData?._id)
			.select("-token -password")
			.populate({
				path: "avatar",
				select: "url format type",
				strictPopulate: false,
			});

		if (user?.bvnNumber) {
			var checkReverseConvertBVN = Buffer.from(
				user?.bvnNumber,
				"base64"
			).toString("binary");
			user.bvnNumber = checkReverseConvertBVN;
		}
		if (user?.ninNumber) {
			var checkReverseConvertNIN = Buffer.from(
				user?.ninNumber,
				"base64"
			).toString("binary");
			user.ninNumber = checkReverseConvertNIN;
		}

		let main = {
			status: "Okay",
			msg: `Welcome ${userData?.firstName} ${userData?.lastName}${
				userData?.is2FAEnabled === "enable"
					? userData?.is2FAType === "authenticator"
						? " Please, Authenticate with your Authenticator App"
						: `Please check your ${userData?.is2FAType} and enter the token sent to proceed`
					: ""
			}`,
			token: accesstoken,
			data: user,
			is2FAEnabled: userData?.is2FAEnabled,
			is2FAType: userData?.is2FAType,
		};

		if (req?.userAuth === "app") {
			const refreshAccesstoken = createUserToken(
				{
					id: userData?._id,
					expAt: moment().add(30, "d"),
				},
				"30d",
				"enable"
			);
			main.refreshToken = refreshAccesstoken;

			await JwtToken.findOneAndUpdate(
				{ user: userData?._id },
				{ refreshToken: refreshAccesstoken }
			);
		}

		res.json(main);

		// res.json({
		// 	status: "Okay",
		// 	msg: `Welcome ${userData?.firstName} ${userData?.lastName}`,
		// 	token: accesstoken,
		// 	data: user,
		// });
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

export const getReferrals = async (req, res) => {
	try {
		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 100,
		};
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let find = { referee: req?.user?._id },
			{ search } = req?.query;

		if (
			req?.user?.isAdmin &&
			req?.userAuth === "webadmin" &&
			req?.query?.allCases
		) {
			delete find.referee;
		}

		if (search) {
			let searchUsers = await UserModel.find({
					$or: [
						{
							firstName: search,
						},
						{
							lastName: search,
						},
						{ email: search },
						{ telephone: search },
					],
				}),
				users = [];

			for (let i = 0; i < searchUsers.length; i++) {
				users?.push(searchUsers?.[i]?._id);
			}

			let find2 = [];
			if (searchUsers?.length > 0) {
				find2 = [...find2, { user: { $in: users } }];
				if (
					req?.user?.isAdmin &&
					req?.userAuth === "webadmin" &&
					req?.query?.allCases
				) {
					find2 = [...find2, { referee: { $in: users } }];
				}
			}
			if (find2?.length > 0)
				find = {
					...find,
					$or: [...find2],
				};
		}

		// let features = new APIfeatures(
		// 	ReferralModel.find(find),
		// 	req?.query,
		// 	"-createdAt"
		// )
		// 	.paginating()
		// 	.sorting();

		// let data = await features.query.populate(
		// 	"user referee",
		// 	"firstName lastName email telephone privilege"
		// );

		// let totalData = await ReferralModel.find(find)?.countDocuments();

		// let paginate = pagination(
		// 	totalData,
		// 	req?.query?.page,
		// 	req?.query?.limit,
		// 	data.length
		// );
		let paginator = await Paginator(ReferralModel, find, {
			...req?.query,
			populate: {
				path: "user referee",
				select: "firstName lastName email telephone privilege",
			},
			sort: "-createdAt",
		});

		res.json({
			msg: "Referral retrieved successfully",
			...paginator,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const LoginUserRefreshToken = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		var usecase = await UseCaseModel.find();

		let userData = await UserModel.findById(req?.user?._id)
			.select(
				"firstName active lastName email avatar slug telephone privilege isEmailVerified lastVisited gender bio isAdmin role status statusText password is2FAEnabled is2FASecret"
			)
			.populate({
				path: "avatar",
				select: "url format type",
				strictPopulate: false,
			});

		// If no user in db
		if (!userData)
			return ErrorResponse(res, 400, "User does not exist", "email");

		if (!userData?.isAdmin)
			if (usecase?.[0]?.login !== "enable")
				return ErrorResponse(
					res,
					400,
					"This service is currently not available, please try again later",
					"login"
				);

		if (!userData?.status) {
			if (userData?.statusText === "pending")
				return res.status(403).json({
					error: [
						{
							msg: `Access denied, your account is ${
								userData?.statusText || "inactive/suspended"
							}. Contact support for help`,
							detail: `Account inactive, either not yet activated or suspended, contact admin`,
						},
					],
				});
			if (userData?.isAdmin && req?.userAuth === "admin")
				if (userData?.privilege !== "superadmin")
					return res.status(403).json({
						error: [
							{
								msg: `Access denied, your account is ${
									userData?.statusText || "inactive/suspended"
								}. Contact support for help`,
								detail: `Account inactive, either not yet activated or suspended, contact admin`,
							},
						],
					});
		}

		if (req?.userAuth === "admin")
			if (!userData?.isAdmin)
				return ErrorResponse(res, 400, `Unauthorised user..`, "user");

		// If login success, create accesstoken
		const accesstoken = createUserToken(
			{
				id: userData._id,
				expAt: moment().add(1, "d"),
			},
			null,
			userData?.is2FAEnabled
		);

		if (userData?.is2FAEnabled !== "enable") {
			await UserModel.findOneAndUpdate(
				{ _id: userData._id },
				{ lastVisited: Date.now() }
			);

			console.log({
				reqAuth: req?.userAuth,
				body: { email: req?.user?.email },
			});
			let userJwt = await JwtToken.findOne({
				user: userData?._id,
				// channel: req?.userAuth,
			});

			if (userJwt) {
				await JwtToken.findByIdAndUpdate(
					userJwt?._id,
					{
						token: accesstoken,
						channel: req?.userAuth,
						deviceProperties: req?.deviceInfo,
					},
					{ new: true }
				);
			} else {
				let newJwt = new JwtToken({
					user: userData?._id,
					token: accesstoken,
					channel: req?.userAuth,
					deviceProperties: req?.deviceInfo,
				});

				await newJwt.save();
			}

			let newActivity = new ActivityModel({
				user: userData?._id,
				message: `Successful Login`,
				reference: userData?._id,
				IdPath: "User",
				deviceProperties: req?.deviceInfo,
				channel: req?.userAuth,
				isAdmin: userData?.isAdmin && req?.userAuth === "admin",
				data: { body: req?.body, headers: req?.headers },
			});

			await newActivity?.save();
		}

		let user = userData;
		delete user?.password;

		let main = {
			msg: `Welcome ${userData?.firstName} ${userData?.lastName}${
				userData?.is2FAEnabled === "enable"
					? " Please, Authenticate with your Authenticator App"
					: ""
			}`,
			token: accesstoken,
			data: user,
			is2FAEnabled: userData?.is2FAEnabled,
		};

		if (req?.userAuth === "app") {
			const refreshAccesstoken = createUserToken(
				{
					id: userData?._id,
					expAt: moment().add(30, "d"),
				},
				"30d",
				"enable"
			);
			main.refreshToken = refreshAccesstoken;

			await JwtToken.findOneAndUpdate(
				{ user: userData?._id },
				{ refreshToken: refreshAccesstoken }
			);
		}

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, path: "server" }],
		});
	}
};

// @route GET /api/v1.1/user
// @desc Get User Details
// @access Private Authenticated User
export const getUserDetails = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let token = req.header("Authorization"),
			verify = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET),
			duration = moment
				.duration(moment(verify?.expAt).diff(moment()))
				.asHours();

		if (duration < 6) {
			var accesstoken = createUserToken({
				id: req?.user?._id,
				expAt: moment().add(1, "d"),
			});

			let userJwt = await JwtToken.findOne({
				user: req?.user?._id,
				channel: req?.userAuth,
			});

			if (userJwt) {
				await JwtToken.findByIdAndUpdate(
					userJwt?._id,
					{ token: accesstoken },
					{ new: true }
				);
			} else {
				let newJwt = new JwtToken({
					user: req?.user?._id,
					token: accesstoken,
					channel: req?.userAuth,
				});

				await newJwt.save();
			}
		}

		let user = await UserModel.findById(req?.user?._id)
			.select("-token -password")
			.populate({
				path: "avatar",
				select: "url format type",
				strictPopulate: false,
			});

		if (user?.bvnNumber) {
			var checkReverseConvertBVN = Buffer.from(
				user?.bvnNumber,
				"base64"
			).toString("binary");
			user.bvnNumber = checkReverseConvertBVN;
		}
		if (user?.ninNumber) {
			var checkReverseConvertNIN = Buffer.from(
				user?.ninNumber,
				"base64"
			).toString("binary");
			user.ninNumber = checkReverseConvertNIN;
		}

		res.json({
			data: user,
			token: duration < 6 ? accesstoken : null,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const reverseString = str => {
	return str === "" ? "" : reverseString(str.substr(1)) + str.charAt(0);
};

// export const createUserToken = (user, length) => {
// 	return jwt.sign(user, process.env.ACCESS_TOKEN_SECRET, {
// 		expiresIn: length ? length : "1d",
// 	});
// };

export const createUserToken = (user, length, is2FA) => {
	let secret =
		process.env.ACCESS_TOKEN_SECRET ||
		`${process.env.AGENT_ACCOUNT_NAME}mysecret`;

	if (is2FA && is2FA === "enable") {
		secret = reverseString(secret);
	}
	return jwt.sign(user, secret, {
		expiresIn: length || "1d",
	});
};

const generateBase32Secret = () => {
	const buffer = crypto.randomBytes(15);
	const base32 = encode(buffer).replace(/=/g, "").substring(0, 24);
	return base32;
};

// @route GET /api/v1.1/user/activate/:email/:id
// @desc Confirm User Mail Account
// @access Public User
export const confirmEmail = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { otp } = req.body;

		var otpCheck = await UserModel.findOne({
			token: otp,
		});

		if (!otpCheck) return ErrorResponse(res, 404, "Invalid otp", "otp");

		let getP = getUniquePasscode(),
			password = `@Pass${getP}`;

		// Create salt && hash
		// Encrypt password
		let salt = await bcrypt.genSalt(12);
		// Save password
		let savePassword = await bcrypt.hash(password, salt);
		// Save data in database
		console.log({ password, email: otpCheck?.email });
		await UserModel.findByIdAndUpdate(
			otpCheck?._id,
			{
				password: savePassword,
				isEmailVerified: true,
				token: "",
			},
			{ new: true }
		);

		try {
			let mailSend = await mailProcessUser({
				...newUser?._doc,
				password,
				type: "login",
				subject: "Your login details",
			});

			if (!mailSend && typeof mailSend !== "undefined")
				return ErrorResponse(res, 400, "Technical issue with mailing system");
		} catch (error) {
			await UserModel.findByIdAndUpdate(
				otpCheck?._id,
				{
					isEmailVerified: false,
					token: otpCheck?.token,
				},
				{ new: true }
			);
			console.log({ error: error.message });
			if (error) return ErrorResponse(res, 400, error.message);
		}

		res.json({
			msg: "Account has been activated!, visit your mail for your login details",
		});
	} catch (error) {
		await UserModel.findByIdAndUpdate(
			otpCheck?._id,
			{
				isEmailVerified: false,
				token: otpCheck?.token,
			},
			{ new: true }
		);
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const confirmEmail2 = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { otp } = req.body;

		var otpCheck = await UserModel.findOne({
			token: otp,
		});

		if (!otpCheck) return ErrorResponse(res, 404, "Invalid otp", "otp");

		if (otpCheck?.isEmailVerified)
			return ErrorResponse(res, 400, "User Email already verified", "email");

		if (otpCheck?.isAdmin) {
			var getP = getUniquePasscode(),
				password = `@Pass${getP}`;

			// Create salt && hash
			// Encrypt password
			let salt = await bcrypt.genSalt(12);
			// Save password
			var savePassword = await bcrypt.hash(password, salt);
			// Save data in database
			console.log({ email: otpCheck?.email, password });
		}

		await UserModel.findByIdAndUpdate(
			otpCheck?._id,
			{
				isEmailVerified: true,
				token: "",
				status: true,
				statusText: "activated",
				password: otpCheck?.isAdmin ? savePassword : otpCheck?.password,
			},
			{ new: true }
		);

		if (otpCheck?.isAdmin) {
			try {
				let mailSend = await mailProcessUser({
					...otpCheck?._doc,
					password,
					type: "login",
					subject: "Your login details",
				});

				if (!mailSend && typeof mailSend !== "undefined")
					return ErrorResponse(res, 400, "Technical issue with mailing system");
			} catch (error) {
				await UserModel.findByIdAndUpdate(
					otpCheck?._id,
					{
						isEmailVerified: false,
						token: otpCheck?.token,
						password: otpCheck?.password,
						status: false,
						statusText: "pending",
					},
					{ new: true }
				);
				console.log({ error: error.message });
				if (error) return ErrorResponse(res, 400, error.message);
			}
		}

		var walletCheck = await WalletModel.findOne({ user: otpCheck?._id });

		if (!walletCheck) {
			try {
				var levelCheck = 1;
				do {
					var wallet_id =
						levelCheck === 1
							? otpCheck?.telephone?.slice(otpCheck?.telephone?.length - 10)
							: getUniquePasscode(10);

					var checkWalletId = await WalletModel.findOne({ wallet_id });
					levelCheck = levelCheck + 1;
				} while (checkWalletId);

				var newWallet = new WalletModel({
					user: otpCheck?._id,
					wallet_id,
				});
				await newWallet.save();
			} catch (error) {
				await WalletModel.findByIdAndDelete(newWallet?._id);
				await UserModel.findByIdAndUpdate(
					otpCheck?._id,
					{
						isEmailVerified: false,
						token: otpCheck?.token,
						status: false,
						statusText: "pending",
						password: otpCheck?.password,
					},
					{ new: true }
				);
				console.log({ error: error.message });
				if (error) return ErrorResponse(res, 400, error.message, "wallet");
			}

			// if (process.env?.MONNIFY_SECRET_KEY) {
			// 	try {
			// 		var resAuth = await axios.post(
			// 			`/api/v1/auth/login`,
			// 			{},
			// 			{
			// 				baseURL: process?.env?.MONNIFY_API_ENDPOINT,
			// 				auth: {
			// 					username: process?.env?.MONNIFY_API_KEY,
			// 					password: process?.env?.MONNIFY_SECRET_KEY,
			// 				},
			// 			}
			// 		);
			// 	} catch (error) {
			// 		console.log({ error: error.message });
			// 		console.log({ errorAPIMonnify: error.response?.data });
			// 	}
			// }

			// if (process.env?.MONNIFY_SECRET_KEY) {
			// 	try {
			// 		let data = {
			// 			accountReference: wallet_id,
			// 			accountName: `${otpCheck?.lastName} ${otpCheck?.firstName}`,
			// 			currencyCode: "NGN",
			// 			contractCode: process?.env?.MONNIFY_CONTRACT_CODE,
			// 			customerEmail: otpCheck?.email,
			// 			customerName: `${otpCheck?.lastName} ${otpCheck?.firstName}`,
			// 			getAllAvailableBanks: true,
			// 		};

			// 		var resMon = await axios.post(
			// 			`/api/v2/bank-transfer/reserved-accounts`,
			// 			data,
			// 			{
			// 				baseURL: process?.env?.MONNIFY_API_ENDPOINT,
			// 				headers: {
			// 					Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
			// 				},
			// 			}
			// 		);
			// 	} catch (error) {
			// 		console.log({ error: error.message });
			// 		console.log({ errorAPIMonnify: error.response?.data });
			// 	}
			// }

			let envAltMain = await EnvAlt.find({}),
				envAlt = envAltMain[0];

			let billerBudKey =
				envAlt?.budpaySecretKey || process?.env?.BUDPAY_SECRET_KEY;

			if (billerBudKey) {
				try {
					let data = {
						last_name: otpCheck?.lastName,
						first_name: otpCheck?.firstName,
						phone: otpCheck?.telephone,
						email: otpCheck?.email,
					};

					var resCustomer = await axios.post(`/customer`, data, {
						baseURL:
							envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${billerBudKey}`,
						},
					});

					var resBudpay = await axios.post(
						`/dedicated_virtual_account`,
						{ customer: resCustomer?.data?.data?.customer_code },
						{
							baseURL:
								envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
							headers: {
								Authorization: `Bearer ${billerBudKey}`,
							},
						}
					);

					await WalletModel.findOneAndUpdate(
						{ user: otpCheck?._id },
						{ budpayAccount: resBudpay?.data?.data }
					);
				} catch (error) {
					console.log({ error: error.message });
					console.log({ errorBudpay: error.response?.data });
				}
			}

			await UserModel.findByIdAndUpdate(
				otpCheck?._id,
				{ wallet: newWallet?._id },
				{ new: true }
			);
		}

		res.json({
			msg: `Account has been activated!, ${
				otpCheck?.isAdmin
					? "visit your mail for your login details"
					: "you can now enjoy the service"
			}`,
		});
	} catch (error) {
		await UserModel.findByIdAndUpdate(
			otpCheck?._id,
			{
				isEmailVerified: false,
				token: otpCheck?.token,
				status: false,
				statusText: "pending",
				password: otpCheck?.password,
			},
			{ new: true }
		);
		if (!walletCheck) {
			// if (process.env?.MONNIFY_SECRET_KEY) {
			// 	if (resMon?.data?.responseBody) {
			// 		await axios.delete(
			// 			`/api/v1/bank-transfer/reserved-accounts/reference/${newWallet?.wallet_id}`,
			// 			{
			// 				baseURL: process?.env?.MONNIFY_API_ENDPOINT,
			// 				headers: {
			// 					Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
			// 				},
			// 			}
			// 		);
			// 	}
			// }
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export let mailProcessUser = async newDev => {
	let envAltMain = await EnvAlt.find({}),
		envAlt = envAltMain[0];

	let mailT = `${envAlt?.dashboardEndpoint || process.env.DASHBOARD_ENDPOINT}/${
		newDev?.type === "login" ? "login" : "activate"
	}`;

	let details = {
		subject: newDev?.subject ? newDev?.subject : "Account Verification Link",
		fullname: newDev?.fullname,
		email: newDev?.email,
		url: mailT,
		// image: `${process.env.BACKEND_ENDPOINT}/Images/logo.png`,
		type: newDev?.type,
		password: newDev?.password,
		token: newDev?.token,
		privilege: newDev?.privilege ? newDev?.privilege : "user",
		Cemail: newDev?.Cemail,
		message: newDev?.message,
		keyword: newDev?.keyword,
	};

	await EmailGmail(details);
};

export const resetPasswordUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { email } = req.body;

		if (!validateEmail(email))
			return res
				.status(400)
				.json({ error: [{ msg: "Invalid emails.", param: "email" }] });

		let userData = await UserModel.findOne({ email: email?.toLowerCase() });

		// If no user in db
		if (!userData)
			return ErrorResponse(res, 404, "User does not exist", "email");

		if (process.env.MY_ENV === "production")
			if (userData?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);

		if (userData?.isAdmin)
			if (mainTimeChecker())
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);

		var token;
		do {
			token = getUniquePasscode(5);

			var checkToken = await UserModel.findOne({ token });
		} while (checkToken);
		console.log({ token, email });
		try {
			let mailSend = await mailProcessUser({
				fullname: `${userData?.lastName} ${userData?.lastName}`,
				email,
				token,
				privilege: userData?.privilege,
				subject: "Password Reset",
				type: "reset",
			});

			if (!mailSend && typeof mailSend !== "undefined")
				return ErrorResponse(res, 400, "Technical issue with mailing system");
		} catch (error) {
			console.log({ error: error.message });
			if (error) return ErrorResponse(res, 400, error.message);
		}

		await UserModel.findOneAndUpdate(
			{ _id: userData._id },
			{
				token,
				isToReset: true,
			}
		);

		res.json({
			msg: `Please input the token sent to you`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const validateResetOtp = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { otp, password } = req.body;

		let otpCheck = await UserModel.findOne({
			token: otp,
		});

		if (!otpCheck) return ErrorResponse(res, 404, "Invalid otp", "otp");

		let errArr = [];

		if (!password || password.length < 6)
			errArr.push({
				msg: `${password}, Password length required of minimum length of 6...`,
				param: "password",
			});

		if (
			!/\d/.test(password) ||
			!/[`!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~]/.test(password)
		)
			errArr.push({
				msg: `${
					password ? `${password}, ` : ""
				}Password must have at least a number and a special character`,
				param: "password",
			});

		let isMatch2 = await bcrypt.compare(password, otpCheck?.password);
		// If error
		if (isMatch2)
			errArr.push({
				msg: "Old password and intending new password cannot be the same...",
				param: "password",
			});

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		// Create salt && hash
		// Encrypt password
		let salt = await bcrypt.genSalt(12);
		// Save password
		let savePassword = await bcrypt.hash(password, salt);
		// Save data in database

		await UserModel.findOneAndUpdate(
			{ _id: otpCheck?._id },
			{
				password: savePassword,
				isToReset: false,
				isThirdParty: false,
				token: "",
			},
			{ new: true }
		);

		let newActivity = new ActivityModel({
			user: otpCheck?._id,
			message: `Password reset`,
			reference: otpCheck?._id,
			IdPath: "User",
			deviceProperties: req?.deviceInfo,
			isAdmin: false,
		});

		await newActivity?.save();

		res.json({
			msg: `Password reset successful`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const updateUserLogo = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		var { avatar } = req.body;

		var finalData = [],
			savedData = [],
			errArr = [];

		await dataValidationControl(
			res,
			[avatar],
			finalData,
			savedData,
			errArr,
			"avatar"
		);

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await UserModel.findOneAndUpdate(
			{ _id: req?.user?._id },
			{
				avatar: savedData[0],
			}
		);

		for (let f = 0; f < savedData.length; f++) {
			try {
				await ContentModel.findByIdAndUpdate(
					savedData[f],
					{
						reference: req?.user?._id,
						user: req?.user?._id,
					},
					{ new: true }
				);
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}
		}
		// console.log({ reqUser: req?.user });
		if (req?.user?.avatar)
			await ContentModel.findByIdAndDelete(req?.user?.avatar);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `Update Avatar`,
			reference: req?.user?._id,
			IdPath: "User",
			deviceProperties: req?.deviceInfo,
			isAdmin: false,
		});

		await newActivity?.save();

		let user = await UserModel.findById(req?.user?._id)
			.select("-token -password")
			.populate({
				path: "avatar",
				select: "url format type",
				strictPopulate: false,
			});
		if (user?.bvnNumber) {
			var checkReverseConvertBVN = Buffer.from(
				user?.bvnNumber,
				"base64"
			).toString("binary");
			user.bvnNumber = checkReverseConvertBVN;
		}
		if (user?.ninNumber) {
			var checkReverseConvertNIN = Buffer.from(
				user?.ninNumber,
				"base64"
			).toString("binary");
			user.ninNumber = checkReverseConvertNIN;
		}
		res.json({ data: user, msg: "Profile picture updated successfully" });
	} catch (error) {
		if (savedData?.length > 0) {
			await removeGeneral([avatar]);
			for (let k = 0; k < savedData?.length; k++) {
				await ContentModel.findByIdAndDelete(savedData[k]);
			}
		}
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const updateUserProfile = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let {
			bio,
			firstName,
			lastName,
			date_of_birth,
			gender,
			bvnNumber,
			ninNumber,
		} = req.body;

		let findUser = await UserModel.findById(req?.user?._id),
			usecase = await UseCaseModel.find();

		if (date_of_birth) {
			var date = moment(date_of_birth);
			if (!date.isValid())
				return ErrorResponse(
					res,
					400,
					"Date of birth format not valid",
					"date_of_birth"
				);

			if (moment(date).diff(moment(), "d") > 0)
				return ErrorResponse(
					res,
					400,
					"Date of birth cannot be a future date",
					"date_of_birth"
				);
		}
		var converterBVN,
			converterNIN,
			checkReverseConvertBVN,
			checkReverseConvertNIN,
			reverseConvertBVN,
			reverseConvertNIN;
		if (bvnNumber || ninNumber) {
			if (bvnNumber) {
				converterBVN = Buffer.from(bvnNumber, "binary").toString("base64");
				reverseConvertBVN = Buffer.from(converterBVN, "base64").toString(
					"binary"
				);
			}
			if (findUser?.bvnNumber) {
				checkReverseConvertBVN = Buffer.from(
					findUser?.bvnNumber,
					"base64"
				).toString("binary");
			}
			if (ninNumber) {
				converterNIN = Buffer.from(ninNumber, "binary").toString("base64");
				reverseConvertNIN = Buffer.from(converterNIN, "base64").toString(
					"binary"
				);
			}
			if (findUser?.ninNumber) {
				checkReverseConvertNIN = Buffer.from(
					findUser?.ninNumber,
					"base64"
				).toString("binary");
			}
			if (
				(findUser?.bvnNumber && checkReverseConvertBVN !== bvnNumber) ||
				!findUser?.bvnNumber ||
				(findUser?.ninNumber && checkReverseConvertNIN !== ninNumber) ||
				!findUser?.ninNumber
			) {
				let wallet = await WalletModel.findOne({ user: req?.user?._id });
				if (wallet && wallet?.monnifyAccount?.accountReference) {
					let envAltMain = await EnvAlt.find({}),
						envAlt = envAltMain[0];
					var tokenBiller = await BillerModel.findOne({
							billerId: { $regex: "monnify", $options: "i" },
						}),
						billerKey =
							tokenBiller?.apiKey ||
							envAlt?.monnifySecretKey ||
							process.env?.MONNIFY_SECRET_KEY,
						billerApi =
							tokenBiller?.secondApiKey ||
							envAlt?.monnifyApiKey ||
							process.env?.MONNIFY_API_KEY;

					if (!billerKey)
						return ErrorResponse(
							res,
							400,
							"This service is currently not available, please try again later",
							"monnify"
						);

					let data = {},
						pending_deficit = 0,
						bvnCharge = 0,
						ninCharge = 0;

					if (!checkReverseConvertBVN)
						if (bvnNumber) {
							let amt = Number(usecase?.[0]?.bvnCharge) || 10;
							bvnCharge = amt;
							pending_deficit += amt;
							data.bvn = bvnNumber;
						}
					if (!checkReverseConvertNIN)
						if (ninNumber) {
							data.nin = ninNumber;
							let amt = Number(usecase?.[0]?.ninCharge) || 60;
							ninCharge = amt;
							pending_deficit += amt;
						}

					if (data.bvn || data?.nin) {
						if (Number(wallet?.available) < Number(pending_deficit))
							return ErrorResponse(
								res,
								400,
								"Insufficient wallet fund",
								"wallet"
							);

						try {
							var resAuth = await axios.post(
								`/api/v1/auth/login`,
								{},
								{
									baseURL:
										envAlt?.monnifyApiEndpoint ||
										process?.env?.MONNIFY_API_ENDPOINT,
									auth: {
										username: billerApi,
										password: billerKey,
									},
								}
							);
						} catch (error) {
							console.log({ error: error.message });
							console.log({ errorAPIMonnify: error.response?.data });
							return ErrorResponse(
								res,
								400,
								error?.response?.data?.error_description
									? error?.response?.data?.error_description
									: error?.message
							);
						}
						try {
							var resMon = await axios.put(
								`/api/v1/bank-transfer/reserved-accounts/${wallet?.wallet_id}/kyc-info`,
								data,
								{
									baseURL:
										envAlt?.monnifyApiEndpoint ||
										process?.env?.MONNIFY_API_ENDPOINT,
									headers: {
										Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
									},
								}
							);
							console.log({
								resMon: resMon?.data,
								responseBody: resMon?.data?.responseBody,
							});
							AccountLinkingDebit(req, res, pending_deficit);
						} catch (error) {
							console.log({ error: error.message });
							console.log({ errorAPIMonnify: error.response?.data });
							return ErrorResponse(
								res,
								400,
								error?.response?.data?.responseMessage ||
									error?.response?.data?.message ||
									error?.message
							);
						}
					}
				}
			}
		}

		await UserModel.findOneAndUpdate(
			{ _id: req?.user?._id },
			{
				bio: bio ? bio : findUser?.bio,
				firstName: firstName ? firstName : findUser?.firstName,
				lastName: lastName ? lastName : findUser?.lastName,
				date_of_birth: date_of_birth
					? moment(date_of_birth).add(moment().utcOffset() / 60, "h")
					: findUser?.date_of_birth,
				gender: gender ? gender?.toLowerCase() : findUser?.gender,
			}
		);
		if (bvnNumber && findUser?.bvnNumber !== converterBVN) {
			await UserModel.findByIdAndUpdate(req?.user?._id, {
				bvnNumber: converterBVN,
			});
		}
		if (ninNumber && findUser?.ninNumber !== converterNIN) {
			await UserModel.findByIdAndUpdate(req?.user?._id, {
				ninNumber: converterNIN,
			});
		}

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `Update profile details`,
			reference: req?.user?._id,
			IdPath: "User",
			deviceProperties: req?.deviceInfo,
			isAdmin: false,
		});

		await newActivity?.save();

		let user = await UserModel.findById(req?.user?._id)
			.select("-token -password")
			.populate({
				path: "avatar",
				select: "url format type",
				strictPopulate: false,
			});
		if (user?.bvnNumber) {
			var checkReverseConvertBVN = Buffer.from(
				user?.bvnNumber,
				"base64"
			).toString("binary");
			user.bvnNumber = checkReverseConvertBVN;
		}
		if (user?.ninNumber) {
			var checkReverseConvertNIN = Buffer.from(
				user?.ninNumber,
				"base64"
			).toString("binary");
			user.ninNumber = checkReverseConvertNIN;
		}
		res.json({ data: user, msg: "Profile updated successfully" });
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export let coundownTimer = time => {
	let toDate = new Date(time).getTime(),
		now = new Date().getTime(),
		distance = toDate - now;

	let hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
	let minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));

	return `${hours}h:${minutes}m`;
};

export let validateEmail = email => {
	const re =
		/^(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
	return re.test(email);
};

export const dataValidationControl = async (
	res,
	data,
	finalData,
	savedData,
	err,
	title
) => {
	try {
		for (let i = 0; i < data?.length; i++) {
			if (!data[i]?.url)
				err?.push({
					msg: `Please check your ${
						title ? title : "product"
					} item, File response url  is required`,
					param: "items",
				});
			if (!data[i]?.id)
				err?.push({
					msg: `Please check your ${
						title ? title : "product"
					} item, File response id  is required`,
					param: "items",
				});
			if (!data[i]?.format)
				err?.push({
					msg: `Please check your ${
						title ? title : "product"
					} item, File response format  is required`,
					param: "items",
				});
			if (!data[i]?.type)
				err?.push({
					msg: `Please check your ${
						title ? title : "product"
					} item, File response type  is required`,
					param: "items",
				});
		}

		for (let a = 0; a < data?.length; a++) {
			let datum = {
				url: data[a]?.url,
				id: data[a]?.id,
				format: data[a]?.format,
				type: data[a]?.type,
				name: data[a]?.name ? data[a]?.name : "",
			};
			finalData.push(datum);
		}

		if (err?.length > 0) return;

		for (let s = 0; s < finalData?.length; s++) {
			let saveMe = new ContentModel({
				...finalData[s],
			});

			await saveMe.save();
			savedData.push(saveMe._id);
		}
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getUsers = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 500,
		};

		let { search, type, activeStatus, statusText, startDate, endDate } =
			req?.query;

		let typeArr = [
			"superadmin",
			"manager",
			"accountant",
			"developer",
			"reseller",
			"topuser",
			"user",
			"marketer",
			"customer-care",
			"standalone",
		];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Invalid user privilege type",
					param: "type",
					suggestions: typeArr,
				},
			]);

		let find = { privilege: type };

		if (startDate || endDate) {
			if (moment(startDate).isValid() || moment(endDate).isValid()) {
				let createdAt = {};

				if (moment(startDate).isValid()) {
					let today = moment(startDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$gte: date,
					};
				}

				if (moment(endDate).isValid()) {
					let today = moment(endDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$lt: date,
					};
				}

				find = {
					...find,
					createdAt,
				};
			}
		}

		if (search) {
			let searchWallet = await WalletModel.findOne({ wallet_id: search }),
				find2 = [
					{
						firstName: search,
					},
					{
						lastName: search,
					},
					{ email: search },
					{ telephone: search },
				];

			if (searchWallet) {
				find2 = [...find2, { wallet: searchWallet?._id }];
			}

			find = {
				...find,
				$or: find2,
			};
		}
		if (
			statusText &&
			["pending", "suspended", "activated"]?.includes(statusText?.toLowerCase())
		) {
			find.statusText = statusText?.toLowerCase();
		}
		if (
			activeStatus &&
			["dormant", "active", "inactive"]?.includes(activeStatus?.toLowerCase())
		) {
			find.activeStatus = activeStatus?.toLowerCase();
		}

		let paginator = await Paginator(UserModel, find, {
			...req?.query,
			select: "-password -token",
			populate: "wallet",
			sort: "-createdAt",
		});
		// let features = new APIfeatures(
		// 	UserModel.find(find),
		// 	req?.query,
		// 	"-createdAt"
		// )
		// 	.paginating()
		// 	.sorting();

		// let data = await features.query
		// 	.select("-password -token")
		// 	.populate("wallet");

		// // if (!nocgbalance)
		// // 	for (let d = 0; d < data.length; d++) {
		// // 		let cgBalance = [];

		// // 		if (["agent"]?.includes(data?.[d]?.privilege) || data?.[d]?.isAdmin) {
		// // 			let cgWallet = await CgBalanceModel.find({
		// // 				user: data?.[d]?._id,
		// // 			});

		// // 			if (cgWallet?.length > 0) {
		// // 				for (let c = 0; c < cgWallet.length; c++) {
		// // 					let datum = {
		// // 						[cgWallet?.[c]?.category?.categoryId]: cgWallet?.[c]?.volume,
		// // 					};
		// // 					cgBalance?.push(req?.userAuth === "api" ? datum : cgWallet?.[c]);
		// // 				}
		// // 			}
		// // 		}
		// // 		let today = moment();
		// // 		let dateInactive = today
		// // 				?.subtract(
		// // 					usecase?.[0]?.inactiveAccountMetricsValue || 1,
		// // 					usecase?.[0]?.inactiveAccountMetricsType || "month"
		// // 				)
		// // 				.toISOString(),
		// // 			dateDormant = today
		// // 				?.subtract(
		// // 					usecase?.[0]?.dormantAccountMetricsValue || 1,
		// // 					usecase?.[0]?.dormantAccountMetricsType || "month"
		// // 				)
		// // 				.toISOString(),
		// // 			find2 = {
		// // 				createdAt: {
		// // 					$gte: dateDormant,
		// // 				},
		// // 				user: data?.[d]?._id,
		// // 			},
		// // 			find3 = {
		// // 				createdAt: {
		// // 					$gte: dateInactive,
		// // 				},
		// // 				user: data?.[d]?._id,
		// // 			},
		// // 			activeStatus = "active",
		// // 			transDormant = await TransactionModel.find(find2),
		// // 			transInactive = await TransactionModel.find(find3),
		// // 			lastActive = await TransactionModel.findOne({ user: data?.[d]?._id });

		// // 		if (transDormant?.length === 0) activeStatus = "dormant";
		// // 		else if (transInactive?.length === 0) activeStatus = "inactive";

		// // 		let datum = {
		// // 			...data?.[d]?._doc,
		// // 			wallet: {
		// // 				...data?.[d]?._doc?.wallet?._doc,
		// // 				cgBalance,
		// // 				wallet_pin: data?.[d]?.wallet?.wallet_pin ? true : false,
		// // 			},
		// // 			activeStatus,
		// // 			activeDate: lastActive ? lastActive?.createdAt : null,
		// // 		};
		// // 		returnData?.push(datum);
		// // 	}

		// let totalData = await UserModel.find(find)?.countDocuments();

		// let paginate = pagination(
		// 	totalData,
		// 	req?.query?.page,
		// 	req?.query?.limit,
		// 	data.length
		// );

		let newFilter = `${statusText ? `&statusText=${statusText}` : ""}${
			activeStatus ? `&activeStatus=${activeStatus}` : ""
		}${startDate ? `&startDate=${startDate}` : ""}${
			endDate ? `&endDate=${endDate}` : ""
		}`;

		let main = paginator;

		main.search = search || newFilter;

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 5
		// );

		res.json(main);
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const getUserTotalAmount = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { type, notransact } = req?.query;

		let typeArr = [
			"superadmin",
			"manager",
			"accountant",
			"developer",
			"reseller",
			"topuser",
			"user",
			"marketer",
			"customer-care",
			"standalone",
		];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Invalid user privilege type",
					param: "type",
					suggestions: typeArr,
				},
			]);

		// let find = { privilege: type };
		// let walletValue = [],
		// 	bonusValue = [],
		// 	commissionValue = [],
		// 	referralValue = [],
		// 	transactionValue = [];

		// fetchInBatchesWithCursor

		// let totalData = await fetchInBatchesWithCursor(UserModel, find, "wallet");
		// let totalData = await UserModel.find(find).populate("wallet");

		// for (let i = 0; i < totalData.length; i++) {
		// 	if (totalData?.[i]?.wallet) {
		// 		walletValue?.push(totalData?.[i]?.wallet?.available);
		// 		bonusValue?.push(totalData?.[i]?.wallet?.bonus);
		// 		commissionValue?.push(totalData?.[i]?.wallet?.commission);
		// 		referralValue?.push(totalData?.[i]?.wallet?.referral);

		// 		if (!notransact) {
		// 			let findTrans = await TransactionModel.find({
		// 				user: totalData?.[i]?._id,
		// 				status: true,
		// 				code: 200,
		// 				domain: "live",
		// 			});

		// 			let amount = findTrans?.reduce((a, i) => (a += Number(i?.amount)), 0);

		// 			transactionValue?.push(amount);
		// 		}
		// 	}
		// }

		// let wallet = walletValue?.reduce((a, i) => (a += Number(i)), 0);
		// let bonus = bonusValue?.reduce((a, i) => (a += Number(i)), 0);
		// let commission = commissionValue?.reduce((a, i) => (a += Number(i)), 0);
		// let referral = referralValue?.reduce((a, i) => (a += Number(i)), 0);
		// let transactions = transactionValue?.reduce((a, i) => (a += Number(i)), 0);
		// let findUsers = await WalletModel.find({ privilege: { $exists: false } });
		// console.log({
		// 	type,
		// 	length: findUsers?.length,
		// 	value: findUsers?.reduce((ac, i) => (ac += i?.available), 0),
		// });

		let lFind = {
				$match: {
					privilege: type,
				},
			},
			nFindin = [
				{
					$group: {
						_id: null,
						available: { $sum: "$available" },
						commission: { $sum: "$commission" },
						bonus: { $sum: "$bonus" },
						referral: { $sum: "$referral" },
						count: { $sum: 1 },
					},
				},
			],
			find1in = [lFind, ...nFindin];

		let dash1in = await WalletModel.aggregate(find1in);

		let main = {
			// transactions,
			// bonus,
			// commission,
			// referral,
			...dash1in?.[0],
			wallet: dash1in?.[0]?.available,
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 60 * 5
		// );

		res.json(main);
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const getUsersWalletPurchase = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { type, search } = req?.query,
			{ user } = req?.params;

		let typeArr = ["purchase", "wallet"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "invalid request type",
					param: "type",
					suggestions: typeArr,
				},
			]);

		let checkId = isValidObjectId(user);
		if (!checkId) return ErrorResponse(res, 400, "User not found", "user");

		let findThisIn = await UserModel.findById(user);

		if (!findThisIn) return ErrorResponse(res, 404, "User not found", "user");

		let find = { user };
		if (type === "wallet") find = { ...find, title: "wallet" };

		if (search) {
			let find2 = [
				{
					item_id: search,
				},
				{
					description: { $regex: search, $options: "i" },
				},
				{
					statusText: { $regex: search, $options: "i" },
				},
			];
			if (type !== "wallet") {
				find2 = [
					...find2,
					{
						reference: { $regex: search, $options: "i" },
					},
					{
						transactionType: { $regex: search, $options: "i" },
					},
					{
						provider: { $regex: search, $options: "i" },
					},
				];
			}
			if (!isNaN(search)) {
				find2 = [
					...find2,
					{
						prevBalance: search,
					},
					{
						balance: search,
					},
					{
						amount: search,
					},
				];
			}
			find = {
				...find,
				$or: [...find2],
			};
		}

		let paginator;

		if (type === "purchase")
			paginator = await Paginator(TransactionModel, find, {
				...req?.query,
				select: `${req?.user?.isAdmin ? "" : "-profit"}`,
				populate: [
					{ path: "commission", select: "amount" },
					,
					{
						path:
							req?.user?.isAdmin && req?.userAuth === "admin"
								? "user authorizer"
								: "user",
						select: "firstName lastName email telephone privilege",
					},
				],
				sort: "-createdAt",
				pagination: "not",
			});
		if (type === "wallet")
			paginator = await Paginator(WalletHistory, find, {
				...req?.query,
				populate: [
					{
						path: "authorizer",
						select: "lastName firstName email privilege telephone",
						strictPopulate: false,
					},
					{
						path: "user",
						select: "lastName firstName email privilege telephone wallet",
						strictPopulate: false,
						populate: { path: "wallet", select: "wallet_id" },
					},
					{ path: "transaction", select: "type properties" },
				],
				sort: "-createdAt",
				pagination: "not",
			});

		let main = {
			msg: `${findThisIn?.lastName} ${type} history retrieved successfully`,
			...paginator,
			search,
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 5
		// );

		res.json(main);
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const RegisterAdmin = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { firstName, lastName, email, telephone, privilege } = req.body;

		let typeArr = [
			"superadmin",
			"manager",
			"accountant",
			"developer",
			// "reseller",
			// "topuser",
			// "user",
			"marketer",
			"customer-care",
		];

		if (!typeArr?.includes(privilege))
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Invalid user privilege type",
					param: "type",
					suggestions: typeArr,
				},
			]);

		let errArr = [];

		if (!validateEmail(email))
			errArr.push({ msg: "Invalid email", param: "email" });

		const checkEmail = await UserModel.findOne({ email: email?.toLowerCase() });
		if (checkEmail)
			errArr.push({
				msg: `Email exist as a ${checkEmail?.privilege}`,
				param: "email",
			});

		const checkTelephone = await UserModel.findOne({ telephone });
		if (checkTelephone)
			errArr.push({
				msg: `Telephone number exist as a ${checkEmail?.privilege}`,
				param: "telephone",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		var newUser, token, referralCode;
		do {
			token = getUniquePasscode(5);

			var checkToken = await UserModel.findOne({ token });
		} while (checkToken);

		do {
			referralCode = getUniquePasscode(5, "a");

			var checkReferral = await UserModel.findOne({
				referralCode: referralCode?.toUpperCase(),
			});
		} while (checkReferral);

		newUser = new UserModel({
			firstName,
			lastName,
			email: email?.toLowerCase(),
			token,
			telephone,
			password: "@Pass4019",
			privilege,
			isAdmin: true,
			referralCode: referralCode?.toUpperCase(),
		});

		await newUser.save();

		try {
			var levelCheck = 1;
			do {
				var wallet_id =
					levelCheck === 1
						? telephone?.slice(telephone?.length - 10)
						: getUniquePasscode(10);

				var checkWalletId = await WalletModel.findOne({ wallet_id });
				levelCheck = levelCheck + 1;
			} while (checkWalletId);

			var newWallet = new WalletModel({
				user: newUser?._id,
				wallet_id,
			});
			await newWallet.save();
		} catch (error) {
			await WalletModel.findByIdAndDelete(newWallet?._id);
			await UserModel.findByIdAndDelete(newUser?._id);
			console.log({ error: error.message });
			if (error) return ErrorResponse(res, 400, error.message);
		}

		// if (process.env?.MONNIFY_SECRET_KEY) {
		// 	try {
		// 		var resAuth = await axios.post(
		// 			`/api/v1/auth/login`,
		// 			{},
		// 			{
		// 				baseURL: process?.env?.MONNIFY_API_ENDPOINT,
		// 				auth: {
		// 					username: process?.env?.MONNIFY_API_KEY,
		// 					password: process?.env?.MONNIFY_SECRET_KEY,
		// 				},
		// 			}
		// 		);
		// 	} catch (error) {
		// 		await WalletModel.findByIdAndDelete(newWallet?._id);
		// 		await UserModel.findByIdAndDelete(newUser?._id);
		// 		console.log({ error: error.message });
		// 		console.log({ errorAPIMonnify: error.response?.data });
		// 		// return ErrorResponse(
		// 		// 	res,
		// 		// 	400,
		// 		// 	error?.response?.data?.error_description
		// 		// 		? error?.response?.data?.error_description
		// 		// 		: error?.message
		// 		// );
		// 	}

		// 	try {
		// 		let data = {
		// 			accountReference: wallet_id,
		// 			accountName: `${lastName} ${firstName}`,
		// 			currencyCode: "NGN",
		// 			contractCode: process?.env?.MONNIFY_CONTRACT_CODE,
		// 			customerEmail: email,
		// 			customerName: `${lastName} ${firstName}`,
		// 			getAllAvailableBanks: true,
		// 		};

		// 		var resMon = await axios.post(
		// 			`/api/v2/bank-transfer/reserved-accounts`,
		// 			data,
		// 			{
		// 				baseURL: process?.env?.MONNIFY_API_ENDPOINT,
		// 				headers: {
		// 					Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
		// 				},
		// 			}
		// 		);
		// 	} catch (error) {
		// 		await WalletModel.findByIdAndDelete(newWallet?._id);
		// 		await UserModel.findByIdAndDelete(newUser?._id);
		// 		console.log({ error: error.message });
		// 		console.log({ errorAPIMonnify: error.response?.data });
		// 		// return ErrorResponse(
		// 		// 	res,
		// 		// 	400,
		// 		// 	error?.response?.data?.responseMessage
		// 		// 		? error?.response?.data?.responseMessage
		// 		// 		: error?.message
		// 		// );
		// 	}
		// }

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		let billerBudKey =
			envAlt?.budpaySecretKey || process?.env?.BUDPAY_SECRET_KEY;

		if (billerBudKey) {
			try {
				let data = {
					last_name: newUser?.lastName,
					first_name: newUser?.firstName,
					phone: newUser?.telephone,
					email: newUser?.email,
				};

				var resCustomer = await axios.post(`/customer`, data, {
					baseURL:
						envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
					headers: {
						Authorization: `Bearer ${billerBudKey}`,
					},
				});

				var resBudpay = await axios.post(
					`/dedicated_virtual_account`,
					{ customer: resCustomer?.data?.data?.customer_code },
					{
						baseURL:
							envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${billerBudKey}`,
						},
					}
				);

				await WalletModel.findOneAndUpdate(
					{ user: newUser?._id },
					{ budpayAccount: resBudpay?.data?.data }
				);
			} catch (error) {
				console.log({ error: error.message });
				console.log({ errorBudpay: error.response?.data });
			}
		}

		try {
			let mailSend = await mailProcessUser({
				...newUser?._doc,
				type: "admin",
				fullname: `${firstName || ""} ${lastName || ""}`,
			});

			if (!mailSend && typeof mailSend !== "undefined")
				return ErrorResponse(res, 400, "Technical issue with mailing system");
		} catch (error) {
			await UserModel.findByIdAndDelete(newUser?._id);
			await WalletModel.findByIdAndDelete(newWallet?._id);

			if (envAlt?.monnifySecretKey || process.env?.MONNIFY_SECRET_KEY) {
				await axios.delete(
					`/api/v1/bank-transfer/reserved-accounts/reference/${newWallet?.wallet_id}`,
					{
						baseURL:
							envAlt?.monnifyApiEndpoint || process?.env?.MONNIFY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
						},
					}
				);
			}

			console.log({ error: error.message });
			if (error) return ErrorResponse(res, 400, error.message);
		}
		console.log({ token, email });

		await UserModel.findByIdAndUpdate(newUser?._id, { wallet: newWallet?._id });

		let newAdmin = await UserModel.findById(newUser?._id)
			.select("-password -token")
			.populate("wallet");

		res.status(201).json({
			status: "Okay",
			msg: `If email exist, admin should visit mail to verify account`,
			data: newAdmin,
		});
	} catch (error) {
		console.log(error.message);
		await UserModel.findByIdAndDelete(newUser?._id);
		await WalletModel.findByIdAndDelete(newWallet?._id);

		// if (process.env?.MONNIFY_SECRET_KEY) {
		// 	if (resMon?.data?.responseBody) {
		// 		await axios.delete(
		// 			`/api/v1/bank-transfer/reserved-accounts/reference/${newWallet?.wallet_id}`,
		// 			{
		// 				baseURL: process?.env?.MONNIFY_API_ENDPOINT,
		// 				headers: {
		// 					Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
		// 				},
		// 			}
		// 		);
		// 	}
		// }

		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const updatePassword = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { oldPassword, newPassword } = req.body;
		let userData = await UserModel.findById(req?.user?._id);

		if (process.env.MY_ENV === "production")
			if (req?.user?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);
		// Know user found by email, comparing password
		let isMatch = await bcrypt.compare(oldPassword, userData.password);
		let errArr = [];
		// If error
		if (!isMatch)
			errArr.push({
				msg: "Invalid old password...",
				param: "oldPassword",
			});

		if (!newPassword || newPassword.length < 6)
			errArr.push({
				msg: `${newPassword}, Password length required of minimum length of 6...`,
				param: "newPassword",
			});

		if (
			!/\d/.test(newPassword) ||
			!/[`!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~]/.test(newPassword)
		)
			errArr.push({
				msg: `${
					newPassword ? `${newPassword}, ` : ""
				}Password must have at least a number and a special character`,
				param: "newPassword",
			});

		let isMatch2 = await bcrypt.compare(newPassword, userData.password);

		// If error
		if (isMatch2)
			errArr.push({
				msg: "Old password and intending new password cannot be the same...",
				param: "newPassword",
			});

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		// Create salt && hash
		// Encrypt password
		let salt = await bcrypt.genSalt(12);
		// Save password
		let savePassword = await bcrypt.hash(newPassword, salt);
		// Save data in database

		await UserModel.findOneAndUpdate(
			{ _id: req?.user?._id },
			{
				password: savePassword,
			},
			{ new: true }
		);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `Update Password`,
			reference: req?.user?._id,
			IdPath: "User",
			deviceProperties: req?.deviceInfo,
			isAdmin: false,
		});

		await newActivity?.save();

		res.json({ msg: "Password updated successfully" });
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const suspendRestoreUser = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { user } = req?.params;

		let checkId = isValidObjectId(user);
		if (!checkId) return ErrorResponse(res, 400, "User not found", "user");

		let findThisIn = await UserModel.findById(user);

		if (!findThisIn) return ErrorResponse(res, 404, "User not found", "user");

		if (findThisIn?.privilege === "superadmin")
			return ErrorResponse(res, 404, "User not valid", "user");

		await UserModel.findByIdAndUpdate(
			user,
			{
				status: !findThisIn?.status ? true : false,
				statusText: !findThisIn?.status ? "activated" : "suspended",
			},
			{ new: true }
		);

		let data = await UserModel.findById(user)
			.select("-password -token")
			.populate("wallet");

		res.json({
			msg: `User ${!findThisIn?.status ? "activated" : "suspended"}`,
			data,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const switchUserAgentUser = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { user } = req?.params,
			{ type } = req?.query,
			typeArr = ["user", "reseller", "topuser", "standalone"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Privilege request not a valid privilege",
					param: "privilege",
					suggestions: typeArr,
				},
			]);

		let checkId = isValidObjectId(user);
		if (!checkId) return ErrorResponse(res, 404, "User not found", "user");

		let findThisIn = await UserModel.findById(user);

		if (!findThisIn) return ErrorResponse(res, 404, "User not found", "user");

		if (findThisIn?.privilege === "superadmin")
			return ErrorResponse(res, 400, "User not valid", "user");

		await UserModel.findByIdAndUpdate(
			user,
			{
				privilege: type,
			},
			{ new: true }
		);

		let data = await UserModel.findById(user)
			.select("-password -token")
			.populate("wallet");

		res.json({
			msg: `User switched to ${type}`,
			data,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const getAllUsers = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service is not available for api channel",
				"auth"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { search } = req?.query;

		let find = {};

		if (search) {
			find = {
				...find,
				$or: [
					{
						firstName: search,
					},
					{
						lastName: search,
					},
					{ email: search },
					{ telephone: search },
				],
			};
		}

		// let data = await UserModel.find(find)
		// 		.select("-password -token")
		// 		.populate("wallet")
		// 		.sort("-createdAt"),
		// 	returnData = [];

		// let paginator = {
		// 	data: await fetchInBatchesWithCursor(UserModel, find, "wallet"),
		// };
		// paginator.paginate = {
		// 	limit: paginator?.data?.length,
		// 	total: paginator?.data?.length,
		// 	result: paginator?.data?.length,
		// };
		let paginator = await Paginator(UserModel, find, {
			...req?.query,
			select: "-password -token",
			populate: "wallet",
			sort: "-createdAt",
			pagination: "not",
		});

		// if (!nocgbalance)
		// 	for (let d = 0; d < data.length; d++) {
		// 		let cgBalance = [];

		// 		if (["agent"]?.includes(data?.[d]?.privilege) || data?.[d]?.isAdmin) {
		// 			let cgWallet = await CgBalanceModel.find({
		// 				user: data?.[d]?._id,
		// 			});

		// 			if (cgWallet?.length > 0) {
		// 				for (let c = 0; c < cgWallet.length; c++) {
		// 					let datum = {
		// 						[cgWallet?.[c]?.category?.categoryId]: cgWallet?.[c]?.volume,
		// 					};
		// 					cgBalance?.push(req?.userAuth === "api" ? datum : cgWallet?.[c]);
		// 				}
		// 			}
		// 		}
		// 		let today = moment();
		// 		let dateInactive = today
		// 				?.subtract(
		// 					usecase?.[0]?.inactiveAccountMetricsValue || 1,
		// 					usecase?.[0]?.inactiveAccountMetricsType || "month"
		// 				)
		// 				.toISOString(),
		// 			dateDormant = today
		// 				?.subtract(
		// 					usecase?.[0]?.dormantAccountMetricsValue || 1,
		// 					usecase?.[0]?.dormantAccountMetricsType || "month"
		// 				)
		// 				.toISOString(),
		// 			find2 = {
		// 				createdAt: {
		// 					$gte: dateDormant,
		// 				},
		// 				user: data?.[d]?._id,
		// 			},
		// 			find3 = {
		// 				createdAt: {
		// 					$gte: dateInactive,
		// 				},
		// 				user: data?.[d]?._id,
		// 			},
		// 			activeStatus = "active",
		// 			transDormant = await TransactionModel.find(find2),
		// 			transInactive = await TransactionModel.find(find3),
		// 			lastActive = await TransactionModel.findOne({ user: data?.[d]?._id });

		// 		if (transDormant?.length === 0) activeStatus = "dormant";
		// 		else if (transInactive?.length === 0) activeStatus = "inactive";

		// 		let datum = {
		// 			...data?.[d]?._doc,
		// 			wallet: {
		// 				...data?.[d]?._doc?.wallet?._doc,
		// 				cgBalance,
		// 				wallet_pin: data?.[d]?.wallet?.wallet_pin ? true : false,
		// 			},
		// 			activeStatus,
		// 			activeDate: lastActive ? lastActive?.createdAt : null,
		// 		};
		// 		returnData?.push(datum);
		// }

		let main = {
			...paginator,
			search,
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 5
		// );

		res.json(main);
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const addBankManual = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { account_number, bank_code, bank_name } = req?.body;

		let checkBank = await ManualAccountModel.findOne({
			bank_code,
			account_number,
		});

		if (checkBank)
			return ErrorResponse(
				res,
				400,
				"This account number has already been added",
				"account_number"
			);

		try {
			var res1 = await axios.get(
				`/bank/resolve?account_number=${account_number}&bank_code=${bank_code}`,
				{
					baseURL: "https://api.paystack.co",
					headers: { Authorization: `Bearer ${process.env.TEMP_PAYSTACK_KEY}` },
				}
			);
		} catch (error) {
			console.log({ error: error.response?.data });
			return ErrorResponse(
				res,
				400,
				error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message
			);
		}

		var newBank = new ManualAccountModel({
			bank_code,
			bank_name,
			user: req?.user?._id,
			account_name: res1?.data?.data?.account_name,
			account_number: res1?.data?.data?.account_number,
		});

		await newBank?.save();

		res.json({ msg: "Account number added successfully", data: newBank });
	} catch (error) {
		if (newBank) {
			await ManualAccountModel.findByIdAndDelete(newBank?._id);
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteBankManual = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { id } = req?.query;

		let checkId = isValidObjectId(id);

		if (!checkId) return ErrorResponse(res, 400, "Invalid update id", "id");

		let findId = await ManualAccountModel.findById(id);

		if (!findId) return ErrorResponse(res, 404, "Bank data not found", "id");

		await ManualAccountModel?.findByIdAndDelete(id, { new: true });

		res.json({
			msg: `${findId?.bank_name} ${findId?.account_number} deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getBankManual = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let data = await ManualAccountModel?.find();

		res.json({ msg: `Bank deleted successfully`, data });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const resetActivities = async (req, res) => {
	try {
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service not available for api channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { type } = req?.query,
			{ user } = req?.params,
			{ telephone, email } = req?.body;
		let typeArr = ["password", "wallet", "login", "details"];

		if (!typeArr?.includes(type?.toLowerCase()))
			return ErrorResponse(res, 400, null, null, [
				{ msg: "Reset Activity not valid", param: "type", values: typeArr },
			]);

		let checkUser = isValidObjectId(user);
		if (!checkUser) return ErrorResponse(res, 400, "User not found", "user");

		let findUser = await UserModel.findById(user);
		if (!findUser) return ErrorResponse(res, 400, "User not found", "user");

		let message = type;

		if (type?.toLowerCase() === "login") {
			await LoginModel.deleteMany({ user });
			message = "Login deactivation";
		}

		if (type?.toLowerCase() === "wallet") {
			await WalletModel.findOneAndUpdate({ user }, { wallet_pin: "" });
			message = "Wallet pin deactivation";
		}

		if (type?.toLowerCase() === "password") {
			var getP = getUniquePasscode(),
				password = `@Pass${getP}`;

			// Create salt && hash
			// Encrypt password
			let salt = await bcrypt.genSalt(12);
			// Save password
			var savePassword = await bcrypt.hash(password, salt);
			// Save data in database
			console.log({ email: findUser?.email, password });

			try {
				let mailSend = await mailProcessUser({
					...findUser?._doc,
					password,
					type: "login",
					subject: "Your login details",
				});

				if (!mailSend && typeof mailSend !== "undefined")
					return ErrorResponse(res, 400, "Technical issue with mailing system");
			} catch (error) {
				console.log({ error: error.message });
				if (error) return ErrorResponse(res, 400, error.message);
			}
			await UserModel.findByIdAndUpdate(user, { password: savePassword });
			message = `New Password sent to ${findUser?.email}, password`;
		}

		if (type?.toLowerCase() === "details") {
			let msg1 = "",
				msg2 = "";
			if (telephone) {
				let errArr = [];
				const checkTelephone = await UserModel.findOne({ telephone });
				if (
					checkTelephone &&
					checkTelephone?._id?.toString() !== user?.toString()
				)
					return ErrorResponse(res, 400, "Telephone number exist", "telephone");

				if (telephone?.startsWith("234"))
					errArr.push({
						msg: "Telephone number should start with 0 digit",
						param: "telephone",
					});
				if (telephone?.startsWith("+"))
					errArr.push({
						msg: "Telephone number should start with 0 digit",
						param: "telephone",
					});

				if (telephone?.length !== 11)
					errArr.push({
						msg: "Telephone number should be 11 digit long",
						param: "telephone",
					});

				if (telephone?.split("")[0]?.toString() !== "0")
					errArr.push({
						msg: "Telephone number should start with 0 digit",
						param: "telephone",
					});

				if (errArr?.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				await UserModel.findByIdAndUpdate(user, { telephone });
				msg1 = "Telephone, ";
			}
			if (email) {
				if (!validateEmail(email))
					return ErrorResponse(res, 400, "Invalid email", "email");
				const checkEmail = await UserModel.findOne({
					email: email?.toLowerCase(),
				});
				if (checkEmail && checkEmail?._id?.toString() !== user?.toString())
					return ErrorResponse(res, 400, "Email exist", "email");

				await UserModel.findByIdAndUpdate(user, {
					email: email?.toLowerCase(),
				});

				msg2 = "Email, ";
			}

			message = `${msg1} ${msg2} details`;
		}

		let data = await UserModel.findById(user)
			.select("-password -token")
			.populate("wallet");

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `reset ${message} for ${findUser?.lastName} ${findUser?.firstName}`,
			domain: req?.userDomain,
			reference: findUser?._id,
			IdPath: "User",
			deviceProperties: req?.deviceInfo,
			isAdmin: true,
		});

		await newActivity?.save();

		res.json({ msg: `${message} reset completed successfully`, data });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteUser = async (req, res) => {
	try {
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service not available for api channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { user } = req?.params;

		let checkUser = isValidObjectId(user);
		if (!checkUser) return ErrorResponse(res, 400, "User not found", "user");

		let findUser = await UserModel.findById(user);
		if (!findUser) return ErrorResponse(res, 400, "User not found", "user");

		if (findUser?.isAdmin)
			if (
				findUser?.privilege === "superadmin" ||
				findUser?.privilege === "agent"
			)
				return ErrorResponse(
					res,
					400,
					"Admins' cannot be deleted, please contact the developer",
					"user"
				);

		let today = moment();
		let date = today.subtract(7, "days").toISOString();

		let findTransactionLatest = await TransactionModel.find({
			user: findUser?._id,
			createdAt: {
				$gte: date,
			},
		});

		if (findTransactionLatest?.length > 0)
			return ErrorResponse(
				res,
				400,
				"Request could not be completed at the moment, please try again later",
				"delete"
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
					"Request could not be completed at the moment, please try again later",
					"reference"
				);
			}
		}

		let newWallet = await WalletModel.findOne({ user });
		if (newWallet?.monnifyAccount) {
			let envAltMain = await EnvAlt.find({}),
				envAlt = envAltMain[0];
			if (envAlt?.monnifySecretKey || process.env?.MONNIFY_SECRET_KEY) {
				try {
					var resAuth = await axios.post(
						`/api/v1/auth/login`,
						{},
						{
							baseURL:
								envAlt?.monnifyApiEndpoint ||
								process?.env?.MONNIFY_API_ENDPOINT,
							auth: {
								username:
									envAlt?.monnifyApiKey || process?.env?.MONNIFY_API_KEY,
								password:
									envAlt?.monnifySecretKey || process?.env?.MONNIFY_SECRET_KEY,
							},
						}
					);
				} catch (error) {
					console.log({ error: error.message });
					console.log({ errorAPIMonnify: error.response?.data });
				}

				if (resAuth?.data?.responseBody?.accessToken) {
					await axios.delete(
						`/api/v1/bank-transfer/reserved-accounts/reference/${newWallet?.wallet_id}`,
						{
							baseURL:
								envAlt?.monnifyApiEndpoint ||
								process?.env?.MONNIFY_API_ENDPOINT,
							headers: {
								Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
							},
						}
					);
				}
			}
		}

		await WalletModel.findByIdAndDelete(newWallet?._id);

		await UserModel.findByIdAndDelete(user);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `deleted ${findUser?.privilege} ${findUser?.lastName} ${findUser?.firstName} account`,
			domain: req?.userDomain,
			reference: findUser?._id,
			IdPath: "User",
			deviceProperties: req?.deviceInfo,
			isAdmin: true,
			data: findUser,
		});

		await newActivity?.save();

		res.json({
			msg: `${newActivity?.message} deletion completed successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const resendOtp = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { email } = req.body;

		if (!validateEmail(email))
			return res
				.status(400)
				.json({ error: [{ msg: "Invalid emails.", param: "email" }] });

		let userData = await UserModel.findOne({ email: email?.toLowerCase() });

		// If no user in db
		if (!userData)
			return ErrorResponse(res, 404, "User does not exist", "email");

		if (userData?.isEmailVerified)
			return ErrorResponse(res, 400, "User Email already verified", "email");

		var token;
		do {
			token = getUniquePasscode(5);

			var checkToken = await UserModel.findOne({ token });
		} while (checkToken);
		console.log({ token });
		try {
			let mailSend = await mailProcessUser({
				fullname: `${userData?.lastName} ${userData?.lastName}`,
				email,
				token,
				subject: "Account Verification Token Resend",
			});

			if (!mailSend && typeof mailSend !== "undefined")
				return ErrorResponse(res, 400, "Technical issue with mailing system");
		} catch (error) {
			console.log({ error: error.message });
			if (error) return ErrorResponse(res, 400, error.message);
		}

		await UserModel.findOneAndUpdate(
			{ _id: userData._id },
			{
				token,
			}
		);

		res.json({
			msg: `Please input the token sent to you`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export let AccountLinkingDebit = async (req, res, returnValue, pender) => {
	try {
		let today = moment(moment().subtract(2, "hours"));
		let date = today.toISOString();

		if (pender) {
			let findExist = await WalletHistory.findOne({
				user: req?.user?._id,
				title: "wallet",
				type: "debit",
				usage: "linking",
				description: `BVN/NIN Account Linking`,
			});
			if (findExist) return;
		}

		let wallet = await WalletModel.findOne({ user: req?.user?._id });
		try {
			var item_id = await getSerialNo(res, WalletHistory, "WH|W", {
				user: req?.user?._id,
				title: "wallet",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
		}

		var debitAvail =
			req?.userDomain === "test" ? wallet?.test_available : wallet?.available;

		var newHistory2 = new WalletHistory({
			user: req?.user?._id,
			prevBalance: Number(debitAvail),
			balance: Number(debitAvail) - Number(returnValue),
			title: "wallet",
			type: "debit",
			usage: "linking",
			description: `BVN/NIN Account Linking`,
			amount: returnValue,
			item_id: item_id || getUniquePasscode(24, "a"),
			domain: req?.userDomain || "live",
			deviceProperties: req?.deviceInfo,
			channel: req?.userAuth || "auth",
		});

		await newHistory2?.save();

		let update =
			req?.userDomain === "test"
				? {
						test_available:
							Number(wallet?.test_available) - Number(returnValue),
				  }
				: {
						available: Number(wallet?.available) - Number(returnValue),
				  };
		if (pender) update.pending_deficit = 0;
		if (pender) update.pending_reason = "";

		await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update);
	} catch (error) {
		console.log({ error: error?.message }, "account linking");
	}
};

export const getSingleUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { user, type } = req?.body;

		let typeArr = ["wallet", "email", "telephone"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, "ID type not", "type", [
				{
					msg: "ID type not valid",
					param: "type",
					suggestions: typeArr,
				},
			]);

		let findUser;
		if (type !== "wallet") {
			findUser = await UserModel.findOne(
				type === "email" ? { email: user } : { telephone: user }
			)
				.select("wallet firstName lastName privilege email telephone")
				.populate("wallet", "wallet_id");

			if (!findUser) return ErrorResponse(res, 404, "User not found", "user");
		} else {
			let findUse = await WalletModel.findOne({ wallet_id: user });

			if (!findUse)
				return ErrorResponse(res, 404, "User wallet ID not found", "user");

			findUser = await UserModel?.findById(findUse?.user)
				.select("wallet firstName lastName privilege email telephone")
				.populate("wallet", "wallet_id");
		}

		if (findUser?._id?.toString() === req?.user?._id?.toString())
			return ErrorResponse(
				res,
				404,
				"Request denied, you cannot transfer to yourself",
				"user"
			);
		console.log({ findUser });
		res.json({
			msg: "User retrieved successfully",
			data: findUser,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const cronJobToUpdateUserPrivilegeInWallet = async () => {
	try {
		console.log("cronJobToUpdateUserPrivilegeInWallet initiated", {
			time: moment(),
		});

		// const cursor = UserModel.find({}).cursor();

		// let batch = [],
		// 	total = 0;
		// for (
		// 	let doc = await cursor.next();
		// 	doc != null;
		// 	doc = await cursor.next()
		// ) {
		// 	batch.push(doc);

		// 	if (batch.length === 500) {
		// 		// Process the batch here
		// 		console.log(`Processing batch of ${batch.length} documents`);
		// 		for (let u = 0; u < batch.length; u++) {
		// 			const element = batch[u],
		// 				findWallet = await WalletModel.findOne({ user: element?._id });
		// 			if (findWallet) {
		// 				if (findWallet?.privilege !== element?.privilege)
		// 					await WalletModel.findByIdAndUpdate(findWallet?._id, {
		// 						privilege: element?.privilege,
		// 					});
		// 			}
		// 			// console.log({
		// 			// 	u,
		// 			// 	privilege: element?.privilege,
		// 			// 	email: element?.email,
		// 			// });
		// 		}
		// 		total += batch?.length;
		// 		batch = []; // Reset the batch
		// 	}
		// }

		// // Process remaining documents
		// if (batch.length > 0) {
		// 	console.log(`Processing final batch of ${batch.length} documents`);
		// }

		let findAllUsers = await UserModel.find({});

		console.log(
			{ totalUsers: findAllUsers?.length },
			"cronJobToUpdateUserPrivilegeInWallet fetched users",
			{ time: moment() }
		);

		for (let u = 0; u < findAllUsers.length; u++) {
			const element = findAllUsers[u],
				findWallet = await WalletModel.findOne({ user: element?._id });
			if (findWallet) {
				if (findWallet?.privilege !== element?.privilege)
					if (element?.email !== "ifeoluwabk4ever@gmail.com")
						await WalletModel.findByIdAndUpdate(findWallet?._id, {
							privilege: element?.privilege,
						});
			}
			// console.log({
			// 	u,
			// 	privilege: element?.privilege,
			// 	email: element?.email,
			// });
		}
		console.log(
			{ totalUsers: findAllUsers?.length },
			"cronJobToUpdateUserPrivilegeInWallet completed",
			{ time: moment() }
		);
	} catch (error) {
		console.log({ err: error.message });
	}
};

export const check2FASetup = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array()?.map(item => {
					return { ...item, message: item?.msg };
				}),
			});

		res.json({
			msg: "You're good to go",
		});
	} catch (error) {
		let message = "Unknown Error";
		if (error instanceof Error) message = error.message;
		console.log({ err: message });
		return res.status(500).json({
			message: `Server: ${message}`,
			error: [
				{
					message: `Server: ${message}`,
					path: "server",
				},
			],
		});
	}
};

export const initiate2FASetup = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array()?.map(item => {
					return { ...item, message: item?.msg };
				}),
			});

		let { type, name, image } = req?.body;

		if (req?.user?.is2FAEnabled === "enable")
			return ErrorResponse(
				res,
				400,
				"2FA has already been enabled on this account",
				"is2FAEnabled"
			);

		if (process.env.MY_ENV === "production")
			if (req?.user?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);

		let base32_secret = "",
			qr = "";

		if (type === "authenticator") {
			base32_secret = generateBase32Secret();

			// Generate a QR code URL for the user to scan
			let totp = new TOTP({
				// issuer: `www.${process.env.AGENT_ACCOUNT_NAME?.toLowerCase()}.com`,
				label: name || process.env.AGENT_ACCOUNT_NAME,
				algorithm: "SHA1",
				digits: 6,
				secret: base32_secret,
				period: 30,
			});

			let otpauth_url = totp.toString();

			console.log({ otpauth_url, base32_secret });

			// Generate and send the QR code as a response
			qr = await QRCode.toDataURL(otpauth_url, {
				errorCorrectionLevel: "H",
				type: "image/jpeg",

				// quality: 1,
				margin: 1,
				width: 200,
				color: {
					dark: "#000000",
					light: "#0000",
				},
			});
			// , err => {
			// 	if (err) {
			// 		return res.status(500).json({
			// 			status: "fail",
			// 			message: "Error while generating QR Code",
			// 		});
			// 	}
			// 	res.json({
			// 		status: "success",
			// 		data: {
			// 			qrCodeUrl: qrUrl,
			// 			secret: base32_secret,
			// 		},
			// 	});
			// });
		}

		if (type === "mail" || type === "telephone") {
			if (type === "telephone")
				if (!req?.user?.telephone)
					return ErrorResponse(
						res,
						400,
						"Please update your profile telephone to proceed",
						"telephone"
					);

			do {
				base32_secret = getUniquePasscode(6);

				var checkToken = await UserModel.findOne({
					is2FASecret: base32_secret,
				});
			} while (checkToken);

			// if (type === "telephone") {
			// 	if (!process.env.TWILIO_ACCOUNT_SID)
			// 		return ErrorResponse(
			// 			res,
			// 			400,
			// 			"Channel is not available at the moment, please try again later"
			// 		);
			// 	try {
			// 		const message = await twilioClient.messages.create({
			// 			body: `Welcome, verify your phone number to proceed use this code: ${base32_secret}`,
			// 			to: req?.user?.telephone || "",
			// 			from: process.env.TWILIO_PHONE,
			// 		});
			// 		console.log({ twilio: message });
			// 	} catch (error) {
			// 		// You can implement your fallback code here
			// 		let message = "Unknown Error";
			// 		if (error instanceof Error) message = error.message;
			// 		console.log({ mess: message, error });
			// 		if (error) return ErrorResponse(res, 400, message);
			// 	}
			// }
			if (type === "mail") {
				// MailReprocess({
				// 	image: `http${
				// 		req?.headers?.host?.includes("localhost") ? "" : "s"
				// 	}://${req?.headers?.host}/Alloy.png`,
				// });

				try {
					let mailSend = await mailProcessUser({
						fullname: `${req?.user?.firstName || ""} ${
							req?.user?.lastName || ""
						}`,
						subject: "2FA Initiation",
						email: req?.user?.email || "",
						privilege: req?.user?.privilege,
						token: base32_secret,
						type: "2fa",
						image,
					});

					if (!mailSend && typeof mailSend !== "undefined")
						return ErrorResponse(
							res,
							400,
							"Technical issue with mailing system"
						);
				} catch (error) {
					console.log({ error: error.message });
					if (error) return ErrorResponse(res, 400, error.message, "mail");
				}
			}
		}

		await UserModel.findByIdAndUpdate(req?.user?._id, {
			is2FASecret: base32_secret,
			is2FAType: type,
		});

		let dd = {};
		dd = {
			...dd,
			message: `Authentication initiated. Please ${
				type !== "authenticator"
					? `check your ${type} and enter the token sent to proceed`
					: `scan the and and enter the token shown to proceed`
			}`,
		};
		if (type === "authenticator") {
			dd = {
				...dd,
				qr,
			};
		}

		res.json(dd);
	} catch (error) {
		let message = "Unknown Error";
		if (error instanceof Error) message = error.message;
		console.log({ err: message });
		return res.status(500).json({
			message: `Server: ${message}`,
			error: [
				{
					message: `Server: ${message}`,
					path: "server",
				},
			],
		});
	}
};

export const enable2FASetup = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array()?.map(item => {
					return { ...item, message: item?.msg };
				}),
			});

		let { token, image, name } = req.body;

		if (process.env.MY_ENV === "production")
			if (req?.user?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);

		if (!req?.user?.is2FASecret)
			return ErrorResponse(
				res,
				400,
				"Please initiate 2FA to proceed",
				"is2FAEnabled"
			);

		let token2 = req?.user?.is2FASecret;
		if (req?.user?.is2FAType === "authenticator") {
			// Generate a QR code URL for the user to scan
			let totp = new TOTP({
				// issuer: `www.${process.env.AGENT_ACCOUNT_NAME?.toLowerCase()}.com`,
				label: name || process.env.AGENT_ACCOUNT_NAME,
				algorithm: "SHA1",
				digits: 6,
				secret: req?.user?.is2FASecret,
				period: 30,
			});

			token2 = totp?.generate();
		}
		if (token2 !== token)
			return ErrorResponse(res, 400, "Authentication failed", "token");
		let resp = {};
		console.log({ body: req?.body, token, token2 });

		resp = {
			message: "Authentication successful",
		};
		if (req?.originalUrl?.includes("/is2fa-validate")) {
			await UserModel.findByIdAndUpdate(req?.user?._id, {
				is2FAEnabled: "enable",
			});

			let user = await UserModel.findById(req?.user?._id)
				.select("-token -password -is2FASecret")
				.populate({
					path: "avatar",
					select: "url format type",
					strictPopulate: false,
				});

			if (user?.bvnNumber) {
				var checkReverseConvertBVN = Buffer.from(
					user?.bvnNumber,
					"base64"
				).toString("binary");
				user.bvnNumber = checkReverseConvertBVN;
			}
			if (user?.ninNumber) {
				var checkReverseConvertNIN = Buffer.from(
					user?.ninNumber,
					"base64"
				).toString("binary");
				user.ninNumber = checkReverseConvertNIN;
			}

			resp = {
				...resp,
				data: user,
			};
		}

		if (req?.originalUrl?.includes("/is2fa-disable")) {
			await UserModel.findByIdAndUpdate(req?.user?._id, {
				is2FAEnabled: "disable",
				is2FASecret: "",
				is2FAType: "",
			});

			let user = await UserModel.findById(req?.user?._id)
				.select("-token -password -is2FASecret")
				.populate({
					path: "avatar",
					select: "url format type",
					strictPopulate: false,
				});

			if (user?.bvnNumber) {
				var checkReverseConvertBVN = Buffer.from(
					user?.bvnNumber,
					"base64"
				).toString("binary");
				user.bvnNumber = checkReverseConvertBVN;
			}
			if (user?.ninNumber) {
				var checkReverseConvertNIN = Buffer.from(
					user?.ninNumber,
					"base64"
				).toString("binary");
				user.ninNumber = checkReverseConvertNIN;
			}

			resp = {
				message: "Authentication disabled",
				data: user,
			};
		}

		if (req?.originalUrl?.includes("/is2fa-authenticate")) {
			// If login success, create accesstoken
			const accesstoken = createUserToken(
				{
					id: req?.user._id?.toString() || "",
					expAt: moment().add(1, "d").toDate(),
				},
				"1d"
			);

			let userJwt = await JwtToken.findOne({
				user: req?.user?._id,
				// channel: req?.userAuth,
			});

			if (userJwt) {
				await JwtToken.findByIdAndUpdate(
					userJwt?._id,
					{
						token: accesstoken,
						channel: req?.userAuth,
						deviceProperties: req?.deviceInfo,
					},
					{ new: true }
				);
			} else {
				let newJwt = new JwtToken({
					user: req?.user?._id,
					token: accesstoken,
					channel: req?.userAuth,
					deviceProperties: req?.deviceInfo,
				});

				await newJwt.save();
			}

			let newActivity = new ActivityModel({
				user: req?.user?._id,
				message: `Successful Login`,
				reference: req?.user?._id,
				IdPath: "User",
				deviceProperties: req?.deviceInfo,
				channel: req?.userAuth,
				isAdmin: req?.user?.isAdmin && req?.userAuth === "webadmin",
			});

			await newActivity?.save();
			let dd = {
				lastVisited: Date.now(),
			};
			if (req?.user?.is2FAType !== "authenticator")
				dd = { ...dd, is2FASecret: "" };
			await UserModel.findOneAndUpdate({ _id: req?.user._id }, dd);

			let user = await UserModel.findById(req?.user?._id)
				.select("-token -password -is2FASecret")
				.populate({
					path: "avatar",
					select: "url format type",
					strictPopulate: false,
				});

			if (user?.bvnNumber) {
				var checkReverseConvertBVN = Buffer.from(
					user?.bvnNumber,
					"base64"
				).toString("binary");
				user.bvnNumber = checkReverseConvertBVN;
			}
			if (user?.ninNumber) {
				var checkReverseConvertNIN = Buffer.from(
					user?.ninNumber,
					"base64"
				).toString("binary");
				user.ninNumber = checkReverseConvertNIN;
			}

			resp = {
				message: `Welcome ${req?.user?.firstName} ${req?.user?.lastName}`,
				token: accesstoken,
				data: user,
			};
		}

		res.json(resp);
	} catch (error) {
		let message = "Unknown Error";
		if (error instanceof Error) message = error.message;
		console.log({ err: message });
		return res.status(500).json({
			message: `Server: ${message}`,
			error: [
				{
					message: `Server: ${message}`,
					path: "server",
				},
			],
		});
	}
};

export const disable2FASetup = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array()?.map(item => {
					return { ...item, message: item?.msg };
				}),
			});

		let { image } = req?.body;

		if (req?.user?.is2FAEnabled !== "enable")
			return ErrorResponse(
				res,
				400,
				"2FA is not enabled on this account",
				"is2FAEnabled"
			);

		if (req?.user?.is2FAType === "authenticator")
			return ErrorResponse(
				res,
				400,
				"2FA type is authenticator, you cannot send comfirmation code on this channel, please check your authenticator app to disable 2FA",
				"is2FAType"
			);
		if (process.env.MY_ENV === "production")
			if (req?.user?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);
		let base32_secret = "",
			qr = "";

		if (req?.user?.is2FAType === "telephone")
			if (!req?.user?.telephone)
				return ErrorResponse(
					res,
					400,
					"Please update your profile telephone to proceed",
					"telephone"
				);

		do {
			base32_secret = getUniquePasscode(6);

			var checkToken = await UserModel.findOne({ is2FASecret: base32_secret });
		} while (checkToken);

		if (req?.user?.is2FAType === "telephone") {
			if (!process.env.TWILIO_ACCOUNT_SID)
				return ErrorResponse(
					res,
					400,
					"Channel is not available at the moment, please try again later"
				);
			// try {
			// 	const message = await twilioClient.messages.create({
			// 		body: `Welcome, disable 2FA on your account, to proceed use this code: ${base32_secret}`,
			// 		to: req?.user?.telephone || "",
			// 		from: process.env.TWILIO_PHONE,
			// 	});
			// 	console.log({ twilio: message });
			// } catch (error) {
			// 	// You can implement your fallback code here
			// 	let message = "Unknown Error";
			// 	if (error instanceof Error) message = error.message;
			// 	console.log({ mess: message, error });
			// 	if (error) return ErrorResponse(res, 400, message);
			// }
		}
		if (req?.user?.is2FAType === "mail") {
			// MailReprocess({
			// 	image: `http${req?.headers?.host?.includes("localhost") ? "" : "s"}://${
			// 		req?.headers?.host
			// 	}/Alloy.png`,
			// });

			try {
				let mailSend = await mailProcessUser({
					fullname: `${req?.user?.firstName || ""} ${
						req?.user?.lastName || ""
					}`,
					subject: "2FA Disabling",
					email: req?.user?.email || "",
					privilege: req?.user?.privilege,
					token: base32_secret,
					type: "2fa",
					keyword: "disabling",
					image,
				});

				if (!mailSend && typeof mailSend !== "undefined")
					return ErrorResponse(res, 400, "Technical issue with mailing system");
			} catch (error) {
				console.log({ error: error.message });
				if (error) return ErrorResponse(res, 400, error.message, "mail");
			}
		}

		await UserModel.findByIdAndUpdate(req?.user?._id, {
			is2FASecret: base32_secret,
		});

		let dd = {};
		dd = {
			...dd,
			message: `Authentication disabling initiated. Please ${
				req?.user?.is2FAType !== "authenticator"
					? `check your ${req?.user?.is2FAType} and enter the token sent to proceed`
					: `scan the and and enter the token shown to proceed`
			}`,
		};
		if (req?.user?.is2FAType === "authenticator") {
			dd = {
				...dd,
				qr,
			};
		}

		res.json(dd);
	} catch (error) {
		let message = "Unknown Error";
		if (error instanceof Error) message = error.message;
		console.log({ err: message });
		return res.status(500).json({
			message: `Server: ${message}`,
			error: [
				{
					message: `Server: ${message}`,
					path: "server",
				},
			],
		});
	}
};


export const resetActivitiesUnAuth = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { email } = req?.query;

		let message = "";

		let findUser = await UserModel.findOne({ email: email?.toLowerCase() });
		if (findUser) {
			await LoginModel.deleteMany({ user: findUser?._id });
			message = "Login deactivation";
		}

		res.json({ message: `${message || "No"} reset completed successfully` });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const renameAdminDev = async () => {
	let findEmail = await UserModel.findOne({
		email: "ifeoluwabk4ever@gmail.com",
	});
	if (findEmail) {
		if (findEmail?.lastName !== "Admin")
			await UserModel.findByIdAndUpdate(findEmail?._id, {
				lastName: "Admin",
				firstName: "Developer",
			});
	}
};