import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsInt, IsNotEmpty, IsString, MinLength } from "class-validator";

export class CreateUserDto {

    @ApiProperty({ description: "User Email" })
    @IsEmail({}, { message: "Invalid email format" })
    @IsNotEmpty({ message: "Email is required" })
    email: string;

    @ApiProperty({ description: "First Name" })
    @IsString()
    @IsNotEmpty({ message: "First name is required" })
    firstname: string;

    @ApiProperty({ description: "Last Name" })
    @IsString()
    @IsNotEmpty({ message: "Last name is required" })
    lastname: string;

    @ApiProperty({ description: "Password" })
    @IsString()
    @IsNotEmpty({ message: "Password is required" })
    @MinLength(6, { message: "Password must be at least 6 characters" })
    password: string;

    @ApiProperty({ description: "Role ID" })
    @IsInt({ message: "roleId must be a number" })
    @IsNotEmpty({ message: "Role ID is required" })
    roleId: number;
}
