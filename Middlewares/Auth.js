import jwt from "jsonwebtoken";
import UserModel from "../Models/UserModel.js";
import mongoose from "mongoose";
import { ErrorResponse } from "./ClassExports.cjs";
import LoginModel from "../Models/LoginModel.js";
import { coundownTimer, reverseString } from "../Controllers/UserController.js";
import ApikeyModel from "../Models/ApikeyModel.js";
import moment from "moment";
import JwtToken from "../Models/JwtToken.js";
import DeviceDetector from "node-device-detector";
import ClientHints from "node-device-detector/client-hints.js";
import UseCaseModel from "../Models/UseCaseModel.js";

export const UserAuth = async (req, res, next) => {
	try {
		let token = req.header("Authorization");
		if (!token)
			return res.status(401).json({
				error: [{ msg: "Forbidden, Unauthorized User", param: "token" }],
			});
		let user,
			tokenAuthCheck = token?.split(" "),
			tokenAuth,
			tokenDomain;

		if (tokenAuthCheck?.[0] === "Bearer") {
			let checkLevel = tokenAuthCheck?.[1]?.split("_")[1];
			let checkKey = await ApikeyModel.findOne(
				checkLevel === "live"
					? { live_key: tokenAuthCheck?.[1] }
					: { test_key: tokenAuthCheck?.[1] }
			);

			if (!checkKey)
				return res.status(403).json({
					error: [
						{
							msg: "Invalid Authentication, Unauthorized User",
							param: "token",
						},
					],
				});

			let thisUser = await UserModel.findById(checkKey?.user);

			if (
				!["reseller", "standalone"]?.includes(thisUser?.privilege) &&
				!thisUser?.isAdmin
			)
				return res.status(403).json({
					error: [
						{
							msg: "Your account is not yet upgraded as a reseller",
							param: "key",
						},
					],
				});

			tokenAuth = "api";
			tokenDomain = checkLevel;

			user = {
				id: checkKey?.user,
			};
		} else {
			let source = req.header("frontend-source");

			let sourceArr = ["webadmin", "webuser", "app"];

			tokenAuth = sourceArr?.includes(source) ? source : "auth";
			tokenDomain = "live";

			let tokenSplit = token.split(".");

			if (tokenSplit.length !== 3)
				return res.status(401).json({
					error: [{ msg: "Forbidden, Unauthorized User", param: "token" }],
				});

			try {
				user = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
				if (
					req?.method?.toUpperCase() !== "GET" &&
					!req?.originalUrl?.includes("/user")
					//  && !req?.originalUrl?.includes("wallet/manage")
				) {
					let userJwt = await JwtToken.findOne({
						user: user?.id,
						// channel: tokenAuth,
					});

					if (!userJwt)
						return ErrorResponse(
							res,
							400,
							"Session timeout, please login again",
							"token"
						);
					if (userJwt?.token !== token) {
						return ErrorResponse(
							res,
							400,
							"Session timeout, please login again",
							"token"
						);
					}
				}
			} catch (error) {
				console.log({ errorAuth: error?.message });
				return res.status(403).json({
					error: [
						{
							msg: "Invalid Authentication, Unauthorized User",
							param: "token",
						},
					],
				});
			}
		}

		let userFind = await UserModel.findById(user?.id).select(
			"slug firstName lastName email isEmailVerified avatar privilege telephone status statusText isAdmin role is2FAEnabled is2FASecret bvnNumber ninNumber is2FAType"
		);

		if (!userFind) {
			return res.status(404).json({
				error: [
					{
						msg: "Unauthorized User, User not found",
						param: "user",
					},
				],
			});
		}

		if (!userFind.isEmailVerified)
			return ErrorResponse(
				res,
				400,
				"Unauthorized User, Please verify your email to continue...",
				"email"
			);

		const detector = new DeviceDetector({
			clientIndexes: true,
			deviceIndexes: true,
			deviceAliasCode: false,
			// ... all options scroll to Setter/Getter/Options
		});

		const clientHints = new ClientHints();
		const userAgent = req.headers["user-agent"];
		const clientHintData = clientHints.parse(req.headers);
		const result1 = detector.detect(userAgent, clientHintData);

		req.user = userFind;
		req.userDomain = tokenDomain;
		req.userAuth = tokenAuth;
		req.deviceInfo = {
			...result1,
			ip: req?.ip,
		};

		next();
	} catch (error) {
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

export const User2FAAuth = async (req, res, next) => {
	try {
		let token = req.header("Authorization");
		if (!token) {
			// if (process.env.MY_ENV!== "production")
			// console.log({ header: req?.headers }, "token");
			return res.status(401).json({
				error: [{ msg: "Forbidden, Unauthorized User", path: "token" }],
			});
		}

		let user,
			tokenAuthCheck = token?.split(" "),
			tokenAuth,
			tokenDomain;

		if (tokenAuthCheck?.[0] === "Bearer") {
			let checkLevel = tokenAuthCheck?.[1]?.split("_")?.[1];
			let checkKey = await ApikeyModel.findOne(
				checkLevel === "live"
					? { live_key: tokenAuthCheck?.[1] }
					: { test_key: tokenAuthCheck?.[1] }
			);

			if (!checkKey)
				return res.status(403).json({
					error: [
						{
							msg: "Invalid Authentication, Unauthorized User",
							path: "token",
						},
					],
				});

			let thisUser = await UserModel.findById(checkKey?.user);

			if (thisUser?.privilege !== "agent" && !thisUser?.isAdmin)
				return res.status(403).json({
					error: [
						{
							msg: "Your account is not yet upgraded as an agent",
							path: "key",
						},
					],
				});

			tokenAuth = "api";
			tokenDomain = checkLevel;

			user = {
				id: checkKey?.user,
			};
		} else {
			let tokenSplit = token?.split(".");

			if (tokenSplit.length !== 3) {
				// if (process.env.MY_ENV!== "production")
				// console.log({ header: req?.headers }, "forbidden");
				return res.status(401).json({
					error: [{ msg: "Forbidden, Unauthorized User", path: "token" }],
				});
			}

			let source = req.header("frontend-source");

			let sourceArr = ["webadmin", "webuser", "app"];

			tokenAuth = sourceArr?.includes(source) ? source : "auth";
			tokenDomain = "live";

			try {
				let secret =
					process.env.ACCESS_TOKEN_SECRET ||
					`${process.env.AGENT_ACCOUNT_NAME}mysecret`;

				secret = reverseString(secret);

				user = jwt.verify(token, secret);

				if (
					req?.method?.toUpperCase() === "GET" &&
					req?.originalUrl?.includes("/user/login")
				) {
					if (tokenAuth !== "app")
						return ErrorResponse(
							res,
							400,
							"Invalid Authorization. Re-login to continue.",
							"token"
						);

					let userJwt = await JwtToken.findOne({
						user: user?.id,
						// channel: tokenAuth,
					});

					if (!userJwt)
						return ErrorResponse(
							res,
							400,
							"Invalid Authorization. Re-login to continue.",
							"token"
						);
					if (userJwt?.refreshToken !== token) {
						return ErrorResponse(
							res,
							400,
							"Invalid Authorization. Re-login to continue.",
							"token"
						);
					}
				}
			} catch (error) {
				// if (process.env.MY_ENV !== "production")
				console.log({ errorAuth: error?.message });
				return res.status(403).json({
					error: [
						{
							msg: "Invalid Authentication, Unauthorized User",
							path: "token",
						},
					],
				});
			}
		}

		let userFind = await UserModel.findById(user?.id).select(
			"slug firstName lastName email isEmailVerified avatar privilege telephone status statusText isAdmin role is2FAEnabled is2FASecret bvnNumber ninNumber is2FAType"
		);

		if (!userFind) {
			return res.status(404).json({
				error: [
					{
						msg: "Unauthorized User, User not found",
						path: "user",
					},
				],
			});
		}

		// if (!userFind.isEmailVerified)
		// 	return ErrorResponse(
		// 		res,
		// 		400,
		// 		"Unauthorized User, Please verify your email to continue...",
		// 		"email"
		// 	);

		const detector = new DeviceDetector({
			clientIndexes: true,
			deviceIndexes: true,
			deviceAliasCode: false,
			// ... all options scroll to Setter/Getter/Options
		});

		const clientHints = new ClientHints();
		const userAgent = req.headers["user-agent"];
		const clientHintData = clientHints.parse(req.headers);
		const result1 = detector.detect(userAgent, clientHintData);

		req.user = userFind;
		req.userDomain = tokenDomain;
		req.userAuth = tokenAuth;
		req.deviceInfo = {
			...result1,
			ip: req?.ip,
		};

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserNonAdminAuth = async (req, res, next) => {
	try {
		if (req.user.isAdmin) {
			return res.status(403).json({
				error: [
					{
						msg: "Unauthorized User, Access denied",
						detail: `Endpoint is available to user alone`,
					},
				],
			});
		}

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserNonApiAuth = async (req, res, next) => {
	try {
		if (req?.userAuth === "api" && !req?.header("InApp"))
			return res.status(403).json({
				error: [
					{
						msg: "This service is not available for api channel",
						detail: `Endpoint is available to direct auth alone`,
						param: "auth",
					},
				],
			});
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserNonAdminResellerAuth = async (req, res, next) => {
	try {
		if (!["reseller", "standalone"]?.includes(req?.user?.privilege)) {
			return res.status(403).json({
				error: [
					{
						msg: "Unauthorized User, Access denied",
						detail: `Endpoint is available to reseller alone`,
					},
				],
			});
		}

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserAdminAuth = async (req, res, next) => {
	try {
		if (!req?.header("InApp"))
			if (!req.user.isAdmin) {
				return res.status(403).json({
					error: [
						{
							msg: "Unauthorized User, Access denied",
							detail: `Endpoint is available to admins alone`,
						},
					],
				});
			}

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserAdminManagerAuth = async (req, res, next) => {
	try {
		if (
			req.user.privilege?.toLowerCase() !== "managers" &&
			req.user.privilege?.toLowerCase() !== "superadmin"
		) {
			return res.status(403).json({
				error: [
					{
						msg: "Unauthorized User, Access denied",
						detail: `Endpoint is available to managers alone`,
					},
				],
			});
		}

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserAdminDevAuth = async (req, res, next) => {
	try {
		if (
			req.user.privilege?.toLowerCase() !== "developer" &&
			req.user.privilege?.toLowerCase() !== "superadmin"
		) {
			return res.status(403).json({
				error: [
					{
						msg: "Unauthorized User, Access denied",
						detail: `Endpoint is available to developer alone`,
					},
				],
			});
		}

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserAdminAccountantAuth = async (req, res, next) => {
	try {
		if (
			req.user.privilege?.toLowerCase() !== "accountant" &&
			req.user.privilege?.toLowerCase() !== "superadmin"
		) {
			return res.status(403).json({
				error: [
					{
						msg: "Unauthorized User, Access denied",
						detail: `Endpoint is available to accountant alone`,
					},
				],
			});
		}

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserActive = async (req, res, next) => {
	try {
		if (!req.user.status) {
			return res.status(403).json({
				error: [
					{
						msg: `Access denied, your account is ${
							req?.user?.statusText
								? req?.user?.statusText
								: "inactive/suspended"
						}`,
						detail: `Account inactive, either not yet activated or suspended, contact admin`,
					},
				],
			});
		}

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserLoginTimer = async (req, res, next) => {
	try {
		let userFind = await UserModel.findOne({
			email: req?.body?.email?.toLowerCase(),
		}).select(
			"slug firstName lastName email isEmailVerified avatar privilege telephone status statusText"
		);

		if (!userFind) {
			return res.status(404).json({
				error: [
					{
						msg: "Unauthorized User, User not found",
						param: "user",
					},
				],
			});
		}

		if (!userFind.isEmailVerified)
			return ErrorResponse(
				res,
				400,
				"Unauthorized User, Please verify your email to continue...",
				"email"
			);

		let findLogin = await LoginModel.findOne({ user: userFind?._id });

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
					403,
					`Your account is currently suspended due to too many attempt... try again in ${coundownTimer(
						findLogin?.duration
					)}. Or you contact admin for a resolution`,
					"login"
				);
			}
		}

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

// Validator function
export const isValidObjectId = id => {
	const { ObjectId } = mongoose.Types;

	if (ObjectId.isValid(id)) {
		if (String(new ObjectId(id)) === id) return true;
		return false;
	}
	return false;
};

export const DevAuth = async (req, res, next) => {
	try {
		let token = req.header("Authorization");
		if (!token)
			return res.status(401).json({
				error: [{ msg: "Forbidden, Unauthorized User", param: "auth" }],
			});

		let newToken = new Buffer(token?.split(" ")[1], "base64")
			?.toString()
			?.split(":");

		if (
			newToken?.[0] !== process?.env?.DEV_USERNAME ||
			newToken?.[1] !== process?.env?.DEV_PASSWORD
		) {
			return res.status(401).json({
				error: [
					{
						msg: "Forbidden, Unauthorized User",
						param: "auth",
						detail: "Endpoint only accessible by the developer",
					},
				],
			});
		}
		req.user = newToken;
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserAuthNonNecessary = async (req, res, next) => {
	try {
		const detector = new DeviceDetector({
			clientIndexes: true,
			deviceIndexes: true,
			deviceAliasCode: false,
			// ... all options scroll to Setter/Getter/Options
		});

		const clientHints = new ClientHints();
		const userAgent = req.headers["user-agent"];
		const clientHintData = clientHints.parse(req.headers);
		const result1 = detector.detect(userAgent, clientHintData);

		let source = req.header("frontend-source");

		let sourceArr = ["webadmin", "webuser", "app"],
			tokenAuth = sourceArr?.includes(source) ? source : "auth",
			tokenDomain = "live";

		req.deviceInfo = {
			...result1,
			ip: req?.ip,
		};

		req.userDomain = tokenDomain;
		req.userAuth = tokenAuth;

		next();
	} catch (error) {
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

export const UserAuthSouceNecessary = async (req, res, next) => {
	try {
		let sourceArr = ["webadmin", "webuser", "app", "api"];

		if (!sourceArr?.includes(req?.userAuth))
			return ErrorResponse(res, 400, null, null, [
				{ msg: `Invalid source header`, param: "frontend-source" },
			]);

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserAuthSouceNecessaryChecker = async (req, res, next) => {
	try {
		let sourceArr = ["webadmin", "webuser", "app", "api"],
			usecase = await UseCaseModel.find();

		if (req?.user) {
			if (req?.user?.privilege !== "superadmin") {
				if (req?.userAuth === "app" && usecase?.[0]?.appStatus !== "enable")
					return ErrorResponse(res, 400, null, null, [
						{
							msg: `Service is currently unavailable, please contact admin`,
							param: "channel",
						},
					]);

				if (req?.userAuth === "api" && usecase?.[0]?.apiStatus !== "enable")
					return ErrorResponse(res, 400, null, null, [
						{
							msg: `Service is currently unavailable, please contact admin`,
							param: "channel",
						},
					]);

				if (req?.userAuth === "webuser" && usecase?.[0]?.webStatus !== "enable")
					return ErrorResponse(res, 400, null, null, [
						{
							msg: `Service is currently unavailable, please contact admin`,
							param: "channel",
						},
					]);

				if (
					req?.userAuth === "webadmin" &&
					usecase?.[0]?.adminStatus !== "enable"
				)
					return ErrorResponse(res, 400, null, null, [
						{
							msg: `Service is currently unavailable, please contact admin`,
							param: "channel",
						},
					]);
			}
		} else {
			if (req?.userAuth === "app" && usecase?.[0]?.appStatus !== "enable")
				return ErrorResponse(res, 400, null, null, [
					{
						msg: `Service is currently unavailable, please contact admin`,
						param: "channel",
					},
				]);

			if (req?.userAuth === "api" && usecase?.[0]?.apiStatus !== "enable")
				return ErrorResponse(res, 400, null, null, [
					{
						msg: `Service is currently unavailable, please contact admin`,
						param: "channel",
					},
				]);

			if (req?.userAuth === "webuser" && usecase?.[0]?.webStatus !== "enable")
				return ErrorResponse(res, 400, null, null, [
					{
						msg: `Service is currently unavailable, please contact admin`,
						param: "channel",
					},
				]);

			if (
				req?.userAuth === "webadmin" &&
				usecase?.[0]?.adminStatus !== "enable"
			)
				return ErrorResponse(res, 400, null, null, [
					{
						msg: `Service is currently unavailable, please contact admin`,
						param: "channel",
					},
				]);
		}

		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};