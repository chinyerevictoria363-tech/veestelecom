import { validationResult } from "express-validator";
import { isValidObjectId } from "../Middlewares/Auth.js";
import {
	ErrorResponse,
	numberWithCommas,
} from "../Middlewares/ClassExports.cjs";
import BecomeAgentModel from "../Models/BecomeAgentModel.js";
import NotificationModel from "../Models/NotificationModel.js";
import UseCaseModel from "../Models/UseCaseModel.js";
import UserModel from "../Models/UserModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import WalletModel from "../Models/WalletModel.js";
import { getSerialNo } from "./DataController.js";
import ReferralModel from "../Models/ReferralModel.js";
import moment from 'moment'

export const becomeAnAgentTopUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let {
			businessName,
			stateOfResidence,
			// ninNumber,
			// dateOfBirth,
			// websiteURL,
			privilege,
		} = req.body;

		let privilegeArr = ["reseller", "topuser"];

		if (!privilegeArr?.includes(privilege))
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Invalid privilege type",
					param: "privilege",
					suggestions: privilegeArr,
				},
			]);

		let usecase = await UseCaseModel.find();
		let wallet = await WalletModel.findOne({ user: req?.user?._id });
		var amount = 0;

		if (!wallet)
			return ErrorResponse(
				res,
				400,
				"This service is currently unavailable, please try again later",
				"wallet"
			);

		if (usecase?.[0]?.resellerUpgrade !== "enable" && privilege === "reseller")
			return ErrorResponse(
				res,
				400,
				"This service is currently unavailable, please try again later",
				"usecase"
			);

		if (usecase?.[0]?.topuserUpgrade !== "enable" && privilege === "topuser")
			return ErrorResponse(
				res,
				400,
				"This service is currently unavailable, please try again later",
				"usecase"
			);

		if (
			usecase?.[0]?.resellerUpgrade === "enable" &&
			privilege === "reseller"
		) {
			amount = usecase?.[0]?.resellerUpgradeFee;

			if (Number(usecase?.[0]?.resellerUpgradeFee) > Number(wallet?.available))
				return ErrorResponse(
					res,
					400,
					`You currently do not have sufficient wallet fund to proceed. Wallet: NGN ${numberWithCommas(
						Number(wallet?.available).toFixed(2)
					)}; Fee: NGN ${numberWithCommas(
						Number(usecase?.[0]?.resellerUpgradeFee).toFixed(2)
					)}`,
					"wallet"
				);
		}

		if (usecase?.[0]?.topuserUpgrade === "enable" && privilege === "topuser") {
			amount = usecase?.[0]?.topuserUpgradeFee;
			if (Number(usecase?.[0]?.topuserUpgradeFee) > Number(wallet?.available))
				return ErrorResponse(
					res,
					400,
					`You currently do not have sufficient wallet fund to proceed. Wallet: NGN ${numberWithCommas(
						Number(wallet?.available).toFixed(2)
					)}; Fee: NGN ${numberWithCommas(
						Number(usecase?.[0]?.topuserUpgradeFee).toFixed(2)
					)}`,
					"wallet"
				);
		}

		if (req?.user?.privilege === "topuser" && privilege === "topuser")
			return ErrorResponse(
				res,
				400,
				"You cannot upgrade to a state you already are",
				"privilege"
			);
		if (req?.user?.privilege === "reseller" && privilege === "reseller")
			return ErrorResponse(
				res,
				400,
				"You cannot upgrade to a state you already are",
				"privilege"
			);

		let findRequest = await BecomeAgentModel.findOne({
			status: false,
			privilege,
			user: req?.user?._id,
		});

		if (findRequest)
			return ErrorResponse(
				res,
				400,
				"You have a pending request, please be patience for a response",
				"request"
			);

		let errArr = [];
		// if (websiteURL) {
		// 	let findURL = await BecomeAgentModel.findOne({
		// 		websiteURL,
		// 		status: true,
		// 		statusText: "approved",
		// 	});

		// 	if (findURL)
		// 		errArr?.push({ msg: "Website URL exist", param: "websiteURL" });
		// }
		let findBusinessName = await BecomeAgentModel.findOne({
			businessName,
			status: true,
			statusText: "approved",
		});

		if (findBusinessName)
			errArr?.push({ msg: "Business name exist", param: "businessName" });

		// let findNin = await BecomeAgentModel.findOne({
		// 	ninNumber,
		// 	status: true,
		// 	statusText: "approved",
		// });

		// if (findNin)
		// 	errArr?.push({ msg: "NIN number exist", param: "businessName" });

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let newAgent = new BecomeAgentModel({
			privilege,
			user: req?.user?._id,
			// websiteURL,
			businessName,
			stateOfResidence,
			// dateOfBirth,
			// ninNumber,
		});

		await newAgent?.save();

		let findAllAgent = await UserModel.find({ isAdmin: true }),
			allArr = [];

		for (let a = 0; a < findAllAgent.length; a++) {
			allArr?.push(findAllAgent?.[a]?._id);
		}

		let returnPriv = privilege;

		if (process?.env?.AGENT_ACCOUNT_NAME === "Spike Mobile")
			if (privilege === "reseller") returnPriv = "api user";

		try {
			var newNotification = new NotificationModel({
				user: req?.user?._id,
				recipients: [...allArr?.reverse()],
				message: `${req?.user?.lastName} ${req?.user?.firstName} of privilege:${req?.user?.privilege} submitted a request to become a ${returnPriv}`,
				priority: true,
			});
			await newNotification.save();
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		if (process?.env?.AGENT_ACCOUNT_NAME === "Spike Mobile") {
			try {
				let today = moment(moment().subtract(24, "hours"));
				let date = today.toISOString();
				var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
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
				transaction: newAgent?._id,
				user: req?.user?._id,
				prevBalance: wallet?.available,
				balance: Number(wallet?.available) - Number(amount),
				usage: "upgrade",
				description: `Upgrade to ${returnPriv} fee`,
				amount,
				item_id: wallet_item_id,
				transPath: "BecomeAgent",
			});

			await newHistory?.save();

			await WalletModel.findOneAndUpdate(
				{ user: req?.user?._id },
				{
					available: Number(wallet?.available) - Number(amount),
				},
				{ new: true }
			);

			await UserModel.findByIdAndUpdate(
				user,
				{
					privilege,
				},
				{ new: true }
			);

			await BecomeAgentModel.findByIdAndUpdate(
				newAgent?._id,
				{
					status: true,
					statusText: "approved",
				},
				{ new: true }
			);

			try {
				var newNotification = new NotificationModel({
					user: req?.user?._id,
					recipients: [req?.user?._id],
					message: `Your request to be a ${returnPriv} has been approved`,
					priority: true,
				});
				await newNotification.save();
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			let sendDetail = await BecomeAgentModel.findById(newAgent?._id).populate(
				"user",
				"email lastName firstName avatar privilege"
			);

			let referral = await ReferralModel.findOne({ user: req?.user?._id });

			if (referral) {
				if (usecase?.[0]?.referralBonus === "enable") {
					let walletUser = await WalletModel.findOne({
						wallet_id: referral?.referee,
					});

					var returnValue2 =
						(Number(usecase?.[0]?.referralCommission) / 100) *
						Number(
							privilege === "topuser"
								? usecase?.[0]?.topuserUpgradeFee
								: usecase?.[0]?.resellerUpgradeFee
						);

					if (walletUser) {
						try {
							let today = moment(moment().subtract(24, "hours"));
							let date = today.toISOString();
							var wallet_item_id = await getSerialNo(
								res,
								WalletHistory,
								"WH|R",
								{
									user: walletUser?.user,
									title: "referral",
									createdAt: {
										$gte: date,
									},
								}
							);
						} catch (error) {
							console.log({ error: error.message });
							return ErrorResponse(res, 400, error.message);
						}

						let checkUser = await UserModel.findById(req?.user?._id);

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
							description: `Upgrade referral bonus for user ${req?.user?.lastName} ${req?.user?.firstName}`,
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
											Number(wallet?.test_referral) + Number(returnValue2),
								  }
								: {
										referral: Number(wallet?.referral) + Number(returnValue2),
								  };
						await WalletModel.findOneAndUpdate(
							{ user: walletUser?.user },
							update
						);
					}
				}
			}
		}

		res.status(201).json({
			msg:
				process.env.AGENT_ACCOUNT_NAME === "Spike Mobile"
					? `Reqeust to be ${returnPriv} upgraded successfully`
					: `Request to be a ${returnPriv} submitted for processing`,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const approveBecomeAnAgentTopUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params;

		let checkId = isValidObjectId(id);

		if (!checkId) return ErrorResponse(res, 400, "Invalid id", "id");

		let findId = await BecomeAgentModel.findById(id);

		if (!findId) return ErrorResponse(res, 404, "Request data not found", "id");

		if (findId?.status)
			return ErrorResponse(res, 404, `Request data already responded to`, "id");

		let { privilege, user } = findId;

		let usecase = await UseCaseModel.find();
		let wallet = await WalletModel.findOne({ user }),
			amount = 0;

		if (privilege === "reseller") {
			amount = usecase?.[0]?.resellerUpgradeFee;
			if (Number(usecase?.[0]?.resellerUpgradeFee) > Number(wallet?.available))
				return ErrorResponse(
					res,
					400,
					`User currently do not have sufficient wallet fund to proceed. Wallet: NGN ${numberWithCommas(
						Number(wallet?.available).toFixed(2)
					)}; Fee: NGN ${numberWithCommas(
						Number(usecase?.[0]?.resellerUpgradeFee).toFixed(2)
					)}`,
					"wallet"
				);
		}

		if (privilege === "topuser") {
			amount = usecase?.[0]?.topuserUpgradeFee;
			if (Number(usecase?.[0]?.topuserUpgradeFee) > Number(wallet?.available))
				return ErrorResponse(
					res,
					400,
					`User currently do not have sufficient wallet fund to proceed. Wallet: NGN ${numberWithCommas(
						Number(wallet?.available).toFixed(2)
					)}; Fee: NGN ${numberWithCommas(
						Number(usecase?.[0]?.topuserUpgradeFee).toFixed(2)
					)}`,
					"wallet"
				);
		}

		try {
			let today = moment(moment().subtract(24, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
				user,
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
			transaction: findId?._id,
			user,
			prevBalance: wallet?.available,
			balance: Number(wallet?.available) - Number(amount),
			usage: "upgrade",
			description: `Upgrade to ${privilege} fee`,
			amount,
			item_id: wallet_item_id,
			transPath: "BecomeAgent",
		});

		await newHistory?.save();

		await WalletModel.findOneAndUpdate(
			{ user },
			{
				available: Number(wallet?.available) - Number(amount),
			},
			{ new: true }
		);

		await UserModel.findByIdAndUpdate(
			user,
			{
				privilege,
			},
			{ new: true }
		);

		await BecomeAgentModel.findByIdAndUpdate(
			findId?._id,
			{
				status: true,
				statusText: "approved",
			},
			{ new: true }
		);

		let returnPriv = privilege;

		if (process?.env?.AGENT_ACCOUNT_NAME === "Spike Mobile")
			if (privilege === "reseller") returnPriv = "api user";

		try {
			var newNotification = new NotificationModel({
				user: req?.user?._id,
				recipients: [user],
				message: `Your request to be a ${returnPriv} has been approved`,
				priority: true,
			});
			await newNotification.save();
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let sendDetail = await BecomeAgentModel.findById(findId?._id).populate(
			"user",
			"email lastName firstName avatar privilege"
		);

		let referral = await ReferralModel.findOne({ user });

		if (referral) {
			if (usecase?.[0]?.referralBonus === "enable") {
				let walletUser = await WalletModel.findOne({
					wallet_id: referral?.referee,
				});

				var returnValue2 =
					(Number(usecase?.[0]?.referralCommission) / 100) *
					Number(
						privilege === "topuser"
							? usecase?.[0]?.topuserUpgradeFee
							: usecase?.[0]?.resellerUpgradeFee
					);

				if (walletUser) {
					try {
						let today = moment(moment().subtract(24, "hours"));
						let date = today.toISOString();
						var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|R", {
							user: walletUser?.user,
							title: "referral",
							createdAt: {
								$gte: date,
							},
						});
					} catch (error) {
						console.log({ error: error.message });
						return ErrorResponse(res, 400, error.message);
					}

					let checkUser = await UserModel.findById(user);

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
						description: `Upgrade referral bonus for user ${checkUser?.lastName} ${checkUser?.firstName}`,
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
										Number(wallet?.test_referral) + Number(returnValue2),
							  }
							: {
									referral: Number(wallet?.referral) + Number(returnValue2),
							  };
					await WalletModel.findOneAndUpdate(
						{ user: walletUser?.user },
						update
					);
				}
			}
		}

		res.json({
			msg: `${sendDetail?.user?.lastName} upgraded to ${returnPriv}`,
			data: sendDetail,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const declineBecomeAnAgentTopUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params,
			{ reason } = req?.body;

		let checkId = isValidObjectId(id);

		if (!checkId) return ErrorResponse(res, 400, "Invalid id", "id");

		let findId = await BecomeAgentModel.findById(id);

		if (!findId) return ErrorResponse(res, 404, "Data not found", "id");

		if (findId?.status)
			return ErrorResponse(res, 404, `Request data already responded to`, "id");

		let { privilege, user } = findId;

		await BecomeAgentModel.findByIdAndUpdate(
			findId?._id,
			{
				status: true,
				statusText: "declined",
				reason,
			},
			{ new: true }
		);

		let returnPriv = privilege;

		if (process?.env?.AGENT_ACCOUNT_NAME === "Spike Mobile")
			if (privilege === "reseller") privilege = "api user";

		try {
			var newNotification = new NotificationModel({
				user: req?.user?._id,
				recipients: [user],
				message: `Your request to be a ${returnPriv} has been declined.\n Reason: ${reason}`,
				priority: true,
			});
			await newNotification.save();
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let sendDetail = await BecomeAgentModel.findById(findId?._id).populate(
			"user",
			"email lastName firstName avatar privilege"
		);

		res.json({
			msg: `${sendDetail?.user?.lastName} upgrading request to ${returnPriv} declined`,
			data: sendDetail,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const getBecomeAnAgentTopUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let findData = await BecomeAgentModel.find()
			.populate("user", "email lastName firstName avatar privilege")
			.sort("-createdAt");

		res.json({
			msg: "Data successfully retrieved",
			data: findData,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};
