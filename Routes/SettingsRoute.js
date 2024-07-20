import express from "express";
import { UserActive, UserAdminAuth, UserAuth } from "../Middlewares/Auth.js";
import SettingsModel from "../Models/SettingsModel.js";
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";

const router = express.Router();

export const SettingsPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "settingsdetails",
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
	.get(UserAuth, async (req, res) => {
		try {
			let settings = await SettingsModel.find();

			var newSet;
			if (settings?.length === 0) {
				var newSet = new SettingsModel({
					electricityCommission: 0.5,
					cablesCommission: 0.5,
					mobile9Commission: 3.0,
					airtelCommission: 2.0,
					gloCommission: 3.0,
					mtnCommission: 2.0,
					minimumDeposit: 3000,
				});
				await newSet.save();
			} else {
				newSet = settings[0];
			}

			res.json({ data: settings[0] });
		} catch (error) {
			console.log(error.message);
			return res.status(500).json({
				error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
			});
		}
	})
	.post(
		UserAuth,
		UserActive,
		UserAdminAuth,
		SettingsPermission,
		async (req, res) => {
			try {
				let {
					electricityCommission,
					educationCommission,
					cablesCommission,
					electricityResellerCommission,
					educationResellerCommission,
					cablesResellerCommission,
					electricityStandaloneCommission,
					educationStandaloneCommission,
					cablesStandaloneCommission,
					mobile9Commission,
					airtelCommission,
					gloCommission,
					mtnCommission,
					mobile9ResellerCommission,
					airtelResellerCommission,
					gloResellerCommission,
					mtnResellerCommission,
					mobile9StandaloneCommission,
					airtelStandaloneCommission,
					gloStandaloneCommission,
					mtnStandaloneCommission,
					mobile9CardCommission,
					airtelCardCommission,
					gloCardCommission,
					mtnCardCommission,
					mobile9CardResellerCommission,
					airtelCardResellerCommission,
					gloCardResellerCommission,
					mtnCardResellerCommission,
					mobile9CardStandaloneCommission,
					airtelCardStandaloneCommission,
					gloCardStandaloneCommission,
					mtnCardStandaloneCommission,
					minimumDeposit,
					bulkSMSCharge,
				} = req.body;

				let settings = await SettingsModel.find();
				var newSet;
				if (settings?.length === 0) {
					var newSet = new SettingsModel({
						electricityCommission: 0.5,
						cablesCommission: 0.5,
						mobile9Commission: 3.0,
						airtelCommission: 2.0,
						gloCommission: 3.0,
						mtnCommission: 2.0,
						minimumDeposit: 3000,
					});
					await newSet.save();
				} else {
					newSet = settings[0];
				}

				await SettingsModel.findOneAndUpdate(
					{ _id: newSet?._id },
					{
						electricityCommission:
							electricityCommission || newSet?.electricityCommission,
						educationCommission:
							educationCommission || newSet?.educationCommission,
						cablesCommission: cablesCommission || newSet?.cablesCommission,
						electricityResellerCommission:
							electricityResellerCommission ||
							newSet?.electricityResellerCommission,
						educationResellerCommission:
							educationResellerCommission ||
							newSet?.educationResellerCommission,
						cablesResellerCommission:
							cablesResellerCommission || newSet?.cablesResellerCommission,
						electricityStandaloneCommission:
							electricityStandaloneCommission ||
							newSet?.electricityStandaloneCommission,
						educationStandaloneCommission:
							educationStandaloneCommission ||
							newSet?.educationStandaloneCommission,
						cablesStandaloneCommission:
							cablesStandaloneCommission || newSet?.cablesStandaloneCommission,
						mobile9Commission: mobile9Commission || newSet?.mobile9Commission,
						airtelCommission: airtelCommission || newSet?.airtelCommission,
						gloCommission: gloCommission || newSet?.gloCommission,
						mtnCommission: mtnCommission || newSet?.mtnCommission,
						mobile9ResellerCommission:
							mobile9ResellerCommission || newSet?.mobile9ResellerCommission,
						airtelResellerCommission:
							airtelResellerCommission || newSet?.airtelResellerCommission,
						gloResellerCommission:
							gloResellerCommission || newSet?.gloResellerCommission,
						mtnResellerCommission:
							mtnResellerCommission || newSet?.mtnResellerCommission,
						mobile9StandaloneCommission:
							mobile9StandaloneCommission ||
							newSet?.mobile9StandaloneCommission,
						airtelStandaloneCommission:
							airtelStandaloneCommission || newSet?.airtelStandaloneCommission,
						gloStandaloneCommission:
							gloStandaloneCommission || newSet?.gloStandaloneCommission,
						mtnStandaloneCommission:
							mtnStandaloneCommission || newSet?.mtnStandaloneCommission,
						minimumDeposit: minimumDeposit || newSet?.minimumDeposit,
						mobile9CardCommission:
							mobile9CardCommission || newSet?.mobile9CardCommission,
						airtelCardCommission:
							airtelCardCommission || newSet?.airtelCardCommission,
						gloCardCommission: gloCardCommission || newSet?.gloCardCommission,
						mtnCardCommission: mtnCardCommission || newSet?.mtnCardCommission,
						mobile9CardResellerCommission:
							mobile9CardResellerCommission ||
							newSet?.mobile9CardResellerCommission,
						airtelCardResellerCommission:
							airtelCardResellerCommission ||
							newSet?.airtelCardResellerCommission,
						gloCardResellerCommission:
							gloCardResellerCommission || newSet?.gloCardResellerCommission,
						mtnCardResellerCommission:
							mtnCardResellerCommission || newSet?.mtnCardResellerCommission,
						mobile9CardStandaloneCommission:
							mobile9CardStandaloneCommission ||
							newSet?.mobile9CardStandaloneCommission,
						airtelCardStandaloneCommission:
							airtelCardStandaloneCommission ||
							newSet?.airtelCardStandaloneCommission,
						gloCardStandaloneCommission:
							gloCardStandaloneCommission ||
							newSet?.gloCardStandaloneCommission,
						mtnCardStandaloneCommission:
							mtnCardStandaloneCommission ||
							newSet?.mtnCardStandaloneCommission,
						bulkSMSCharge: bulkSMSCharge || newSet?.bulkSMSCharge,
					},
					{ new: true }
				);

				let newSettings = await SettingsModel.findOne({ _id: newSet?._id });

				res.json({
					msg: `Settings updated`,
					data: newSettings,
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
