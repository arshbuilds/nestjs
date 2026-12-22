import { Body, Controller, Post } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { CreateUserDto } from './dto/create-user.dto.js'

@Controller('users')
export class UsersController {
    constructor(private readonly userService: UsersService) { };

    @Post()
    async createUser(@Body() body: CreateUserDto) {

            return await this.userService.createUser(body);
        
    }
}
