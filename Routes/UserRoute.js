import express from "express";
import { check, param, query } from "express-validator";
import {
	addBankManual,
	check2FASetup,
	confirmEmail2,
	deleteBankManual,
	deleteUser,
	disable2FASetup,
	enable2FASetup,
	getAllUsers,
	getBankManual,
	getReferrals,
	getSingleUser,
	getUserDetails,
	getUsers,
	getUsersWalletPurchase,
	getUserTotalAmount,
	initiate2FASetup,
	LoginUser,
	LoginUserRefreshToken,
	RegisterAdmin,
	RegisterUser,
	resendOtp,
	resetActivities,
	resetActivitiesUnAuth,
	resetPasswordUser,
	suspendRestoreUser,
	switchUserAgentUser,
	updatePassword,
	updateUserLogo,
	updateUserProfile,
	validateResetOtp,
} from "../Controllers/UserController.js";
import {
	DevAuth,
	User2FAAuth,
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserAuthNonNecessary,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
	UserLoginTimer,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import ActivityModel from "../Models/ActivityModel.js";
import JwtToken from "../Models/JwtToken.js";
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import { client } from "../Server.js";
import { timeRestrictionMiddleware } from "../Middlewares/RateLimiter.js";

const router = express.Router();

export const UserEditPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "editprofiledetails",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserSwitchPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "switchprofiledetails",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserSuspendPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "suspendprofiledetails",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserAddAdminPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "addadminprofiledetails",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const UserAddBankPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "addbankprofiledetails",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

router
	.route("/")
	.post(
		UserAuthNonNecessary,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("email", "Email is required").isEmail(),
			check("telephone", "Telephone is required").isMobilePhone("any"),
			check("lastName", "Lastname required").notEmpty(),
			check("firstName", "Firstname required").notEmpty(),
			check(
				"password",
				"Password length required of minimum length of 6"
			).isLength({
				min: 6,
			}),
		],
		RegisterUser
	)
	.get(
		UserAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		getUserDetails
	)
	.put(UserAuth, UserNonApiAuth, updateUserProfile);

router.put(
	"/update-avatar",
	UserAuth,
	UserNonApiAuth,

	[
		check("avatar.url", "Valid Image url is required").isURL(),
		check("avatar.id", "Image ID required").notEmpty(),
	],
	updateUserLogo
);

router
	.route("/manage-manual-bank")
	.post(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		UserAddBankPermission,
		[
			check("bank_code", "Account bank name/code is required").isNumeric(),
			check("bank_name", "Account bank name/code is required").notEmpty(),
			check("account_number", "Account number is required").isNumeric(),
		],
		addBankManual
	)
	.delete(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		UserAddBankPermission,
		[query("id", "Valid id is required").isMongoId()],
		deleteBankManual
	)
	.get(UserAuth, UserNonApiAuth, getBankManual);

router.put(
	"/update-password",
	UserAuth,
	UserNonApiAuth,

	[
		check("oldPassword", "Old password required").notEmpty(),
		check("newPassword", "New password required").notEmpty(),
	],
	updatePassword
);

router
	.route("/reset-password")
	.put(
		UserLoginTimer,
		// timeRestrictionMiddleware,
		[check("email", "Email required").isEmail()],
		resetPasswordUser
	)
	.post(
		// timeRestrictionMiddleware,
		[
			check("otp", "Otp token required").notEmpty(),
			check(
				"password",
				"Password length required of minimum length of 6"
			).isLength({
				min: 6,
			}),
		],
		validateResetOtp
	);

router
	.route("/login")
	.post(
		UserAuthNonNecessary,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("email", "Email/Telephone detail is required").notEmpty(),
			check(
				"password",
				"Password length required of minimum length of 6"
			).isLength({
				min: 6,
			}),
		],
		LoginUser
	)
	.get(
		User2FAAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		LoginUserRefreshToken
	);

router.route("/logout").post(UserAuth, async (req, res) => {
	try {
		let fetchedKeys = client.keys();
		client?.del(fetchedKeys?.filter(it => it?.includes(req?.user?._id)));

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `Successful Logout`,
			reference: req?.user?._id,
			IdPath: "User",
			deviceProperties: req?.deviceInfo,
			isAdmin: req?.user?.isAdmin && req?.userAuth === "webadmin",
		});

		await newActivity?.save();

		await JwtToken.deleteMany({
			user: req?.user?._id,
			// channel: req?.userAuth
		});

		res.json({ msg: "Logout successful" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
});

router.post(
	"/otp",

	[check("otp", "Otp required").notEmpty()],
	confirmEmail2
);

router
	.route("/resend-otp")
	.patch([check("email", "Email required").isEmail()], resendOtp);

router.post(
	"/register-agent",
	DevAuth,

	[
		check("email", "Email is required").isEmail(),
		check("telephone", "Telephone is required").isMobilePhone("any"),
		check("lastName", "Lastname required").notEmpty(),
		check("firstName", "Firstname required").notEmpty(),
	],
	RegisterAdmin
);

router.route("/manage-referral").get(UserAuth, UserNonApiAuth, getReferrals);

router
	.route("/manage-users")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,

		[query("type", "User privilege case required").notEmpty()],
		getUsers
	)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAddAdminPermission,
		[
			check("email", "Email is required").isEmail(),
			check("telephone", "Telephone is required").isMobilePhone("any"),
			check("lastName", "Lastname required").notEmpty(),
			check("firstName", "Firstname required").notEmpty(),
			check("privilege", "User type privilege required").notEmpty(),
		],
		RegisterAdmin
	);

router
	.route("/is2fa-initiate")
	.post(
		UserAuth,
		UserActive,
		[check("type", "2FA type required").isIn(["mail", "authenticator"])],
		initiate2FASetup
	)
	.put(UserAuth, UserActive, disable2FASetup)
	.get(UserAuth, check2FASetup);

router
	.route("/is2fa-authenticate")
	.put(
		User2FAAuth,
		[check("token", "Authenticator token required").notEmpty()],
		enable2FASetup
	);

router
	.route(["/is2fa-disable", "/is2fa-validate"])
	.put(
		UserAuth,
		[check("token", "Authenticator token required").notEmpty()],
		enable2FASetup
	);

router
	.route("/manage-users/all-users")
	.get(UserAuth, UserNonApiAuth, UserAdminAuth, getAllUsers)
	.put(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,

		[query("type", "User privilege case required").notEmpty()],
		getUserTotalAmount
	);

router
	.route("/manage-users/retrieve-detail")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[
			check("type", "Action type is required").notEmpty(),
			check("user", "Valid user id is required").notEmpty(),
		],
		getSingleUser
	);

router
	.route("/manage-users/:user")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,

		[
			query("type", "Action type is required").notEmpty(),
			param("user", "Valid user id is required").isMongoId(),
		],

		getUsersWalletPurchase
	)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserSuspendPermission,
		[
			query("type", "Action type is required").notEmpty(),
			param("user", "Valid user id is required").isMongoId(),
		],
		suspendRestoreUser
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserSwitchPermission,
		[
			query("type", "Privilege type is required").notEmpty(),
			param("user", "Valid user id is required").isMongoId(),
		],
		switchUserAgentUser
	)
	.patch(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserEditPermission,
		timeRestrictionMiddleware,
		[
			query("type", "Privilege type is required").notEmpty(),
			param("user", "Valid user id is required").isMongoId(),
		],
		resetActivities
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserEditPermission,
		timeRestrictionMiddleware,
		[param("user", "Valid user id is required").isMongoId()],
		deleteUser
	);

router
	.route("/reset-activities")
	.put(
		UserAuthNonNecessary,
		[query("email", "Email detail is required").isEmail()],
		resetActivitiesUnAuth
	);


export default router;
