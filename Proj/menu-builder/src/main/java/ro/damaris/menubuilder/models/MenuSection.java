package ro.damaris.menubuilder.models;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public abstract class MenuSection extends BaseElement {

    protected String name;
    protected List<BaseElement> children = new ArrayList<>();

    public MenuSection(String name) {
        this.name = name;
    }

    @Override
    public void add(BaseElement element) {
        children.add(element);
    }

    @Override
    public void remove(BaseElement element) {
        children.remove(element);
    }

    @Override
    public BaseElement get(int index) {
        return children.get(index);
    }

    @Override
    public void print(String indent) {
        System.out.println(indent + getClass().getSimpleName() + ": " + name);
        for (BaseElement child : children) {
            child.print(indent + "  ");
        }
    }
}
