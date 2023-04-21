import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";

import Button from "../button/button";
import { useState } from "react";
import { Link } from "react-router-dom";

const links = [
	{ id: 1, name: "About", url: "#about" },
	{ id: 1, name: "Contact", url: "https://wa.link/ln97sf" },
	{ id: 1, name: "Services", url: "#services" },
];

const Navigation = () => {
	const [showNav, setShowNav] = useState(false);
	const [nav, setNav] = useState(false);

	window.onscroll = () => {
		window.pageYOffset > 200
			? // console.log(pageYOffset)
			  setNav(true)
			: setNav(false);
	};

	const handleNav = () => {
		setShowNav(!showNav);
	};

	const closeNav = () => {
		setShowNav(false);
	};
	console.log({ nav });
	return (
		<nav className="tw-container tw-mx-auto tw-px-4 tw-flex tw-justify-between tw-items-center tw-absolute tw-inset-x-0 tw-x-50 py-3">
			<span className="tw-text-main tw-uppercase tw-font-medium tw-text-xl">
				<Link
					to="/"
					className="text-decoration-none text-dark d-flex align-items-center">
					<img
						src={process.env.REACT_APP_IMAGE_URL}
						alt={`logo ${process.env.REACT_APP_NAME}`}
						className="logo logo-height logo2 me-1 rounded10"
					/>
				</Link>
			</span>
			<div className="md:tw-flex tw-gap-8 tw-hidden">
				{links.map((link, id) => (
					<span key={id}>
						<a href={link.url} className="tw-text-main tw-uppercase">
							{link.name}
						</a>
					</span>
				))}
			</div>
			<div className="">
				<div className="tw-hidden md:tw-block">
					<Button />
				</div>
				<div
					className="md:tw-hidden tw-p-2 tw-pointer-cursor"
					onClick={handleNav}>
					<MenuIcon />
				</div>
			</div>

			{/* mobile */}
			{showNav && (
				<div
					data-aos="fade-right"
					data-aos-offset="300"
					// data-aos-easing="ease-in-sine"
					data-aos-easing="ease-out-cubic"
					data-aos-duration="800"
					className={`tw-fixed tw-inset-y-0 tw-left-0 tw-z-50 tw-w-5/6 lg:tw-hidden tw-flex ${
						!showNav && "hidden"
					}`}>
					<div
						className="tw-fixed -tw-z-[1] tw-opacity-30 tw-inset-0 tw-bg-dark"
						onClick={closeNav}></div>
					<div className="tw-w-full tw-px-12 tw-py-10 tw-bg-tetiary tw-h-screen">
						<div className="tw-flex tw-justify-between tw-items-center tw-mb-8">
							<span className="tw-text-main tw-uppercase tw-font-medium tw-text-xl">
								<Link
									to="/"
									className="text-decoration-none text-dark d-flex align-items-center">
									<img
										src={process.env.REACT_APP_IMAGE_URL}
										alt={`logo ${process.env.REACT_APP_NAME}`}
										className="logo logo-height logo2 me-1 rounded10"
									/>
								</Link>
							</span>
							<button className="tw-text-white tw-p-4" onClick={handleNav}>
								<CloseIcon fontSize="large" />
							</button>
						</div>
						<ul className="tw-mt-12">
							{links.map((link, id) => (
								<li className={`tw-mb-10 ${!showNav && "tw-hidden"}`} key={id}>
									<a
										href={link.link}
										className="tw-text-white tw-text-2xl tw-font-medium tw-text-decoration-none"
										onClick={closeNav}>
										{link.name}
									</a>
								</li>
							))}
						</ul>
						<div className="md:tw-hidden">
							<Button />
						</div>
					</div>
				</div>
			)}
		</nav>
	);
};

export default Navigation;
