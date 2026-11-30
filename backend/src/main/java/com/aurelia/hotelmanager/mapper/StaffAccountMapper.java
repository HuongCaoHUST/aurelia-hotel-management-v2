package com.aurelia.hotelmanager.mapper;

import com.aurelia.hotelmanager.dto.response.StaffAccountResponse;
import com.aurelia.hotelmanager.model.Role;
import com.aurelia.hotelmanager.model.User;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface StaffAccountMapper {

    @Mapping(target = "fullName",
            expression = "java((user.getFirstName() + \" \" + user.getLastName()).trim())")
    @Mapping(target = "enabled",
            expression = "java(user.getStatus() == com.aurelia.hotelmanager.model.AccountStatus.ACTIVE)")
    @Mapping(target = "roles", source = "roles")
    @Mapping(target = "avatarUrl",
            expression = "java(user.getAvatarObjectKey() == null ? null : \"/auth/staff/\" + user.getId() + \"/avatar\")")
    StaffAccountResponse toResponse(User user);

    StaffAccountResponse.RoleSummaryResponse toRoleSummary(Role role);
}
