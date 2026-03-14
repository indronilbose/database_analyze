import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import logoImg from '../assets/callopslogo.png';

const RequestReset: React.FC = () => {
    const [email, setEmail] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const navigate = useNavigate();
    const [isLoading, setIsLoading] = useState(false);
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setIsSubmitting(true);
        try {
            const response: any = await axios.post(`${import.meta.env.VITE_API_AUTH_URL}/auth/forgot-password`, { email });
            setEmail("")
            toast.success("Please check your email for the password reset link.");
            navigate("/auth")
        } catch (error) {
            toast.error("User with this email does not exists.");
        } finally {
            setIsSubmitting(false);
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full flex items-center justify-center px-4 sm:px-6 lg:px-8">
            <div className="w-full max-w-md space-y-6">
                <div className="text-center">
                    <div className="inline-flex items-center justify-center w-[95px] h-[95px]  from-blue-600 to-indigo-600 rounded-full mb-4">
                        <img
                            src={logoImg}
                            alt="Background"
                            className="w-full h-auto"
                        />
                    </div>
                    <h1 className="text-2xl font-bold">
                        Forgot Password
                    </h1>
                    <p className="mt-2">
                        Enter your email
                    </p>
                </div>
                <Card className="w-full max-w-md">
                    <form onSubmit={handleSubmit}>
                        <CardContent className="space-y-4">
                            <div className="mt-6">
                                <Label htmlFor="email" >Email</Label>
                                <Input
                                    className="mt-2"
                                    id="email"
                                    type="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="text-end pr-4 ">
                                <button
                                    type="button"
                                    className="text-sm text-hotel-primary hover:underline"
                                    onClick={() => navigate("/auth")}
                                >
                                    Back to login
                                </button>
                            </div>
                            <Button
                                type="submit"
                                className="w-full  hover:bg-hotel-primary/90"
                                disabled={isLoading}
                            >
                                {isLoading ? (
                                    <>
                                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 " xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Sending...
                                    </>
                                ) : (
                                    "Send Reset Link"
                                )}
                            </Button>
                        </CardContent>
                    </form>
                </Card>
            </div>
        </div>
    );
};

export default RequestReset;