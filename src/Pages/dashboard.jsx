import React, { useContext } from "react";
import Dashboard from "../Components/Dashboard";
import { GlobalState } from "../Data/Context";
import icon1 from "../Assets/Group (4).png";
import icon2 from "../Assets/Group (3).png";
import icon3 from "../Assets/Group (3).png";
import icon4 from "../Assets/Group (5).png";

const MainDashboard = () => {
	const { wallet, allUsers, numberWithCommas, nairaSignNeutral } =
		useContext(GlobalState);
	let usersArr = [
		{
			name: "total users",
			number: allUsers?.data
				? numberWithCommas(
						Number(allUsers?.data?.filter(item => !item?.isAdmin)?.length)
				  )
				: 0,
			color: "linear-gradient(90deg, #DE0DE2 16.14%, #0E102D 101.45%)",
			link: "/users/users",
			icon: icon1,
		},
		{
			name: "total agents",
			number: allUsers?.data
				? numberWithCommas(
						Number(
							allUsers?.data?.filter(
								item => !item?.isAdmin && item?.privilege === "reseller"
							)?.length
						)
				  )
				: 0,
			color: "linear-gradient(90deg, #F45F83 16.14%, #9E1A2A 101.45%)",
			link: "/users/agents",
			type: "amount",
			icon: icon2,
		},
		{
			name: "total commission",
			number: `${nairaSignNeutral}${
				wallet?.wallet_details?.totalGeneral?.commissionTotal
					? numberWithCommas(
							Number(
								wallet?.wallet_details?.totalGeneral?.commissionTotal
							).toFixed(2)
					  )
					: 0
			}`,
			color: "linear-gradient(90.18deg, #3199B7 -52.19%, #144468 81.92%)",
			link: "/transactions",
			icon: icon3,
		},
		{
			name: "total expenses",
			number: `${nairaSignNeutral}${
				wallet?.wallet_details?.totalGeneral?.purchase
					? numberWithCommas(
							Number(wallet?.wallet_details?.totalGeneral?.purchase).toFixed(2)
					  )
					: 0
			}`,
			color: "linear-gradient(90.18deg, #84C7DB -52.19%, #377FB6 81.92%)",
			link: "/transactions",
			icon: icon4,
		},
	];

	return <Dashboard usersArr={usersArr} />;
};

export default MainDashboard;
