import { useNavigate } from "react-router-dom";
const Button = () => {
	let navigate = useNavigate();

	return (
		<button
			onClick={() => navigate("/login")}
			className="tw-h-16 tw-px-8 tw-bg-main tw-text-white tw-font-medium tw-uppercase">
			get started
		</button>
	);
};

export default Button;
